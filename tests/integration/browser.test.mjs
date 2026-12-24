import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { startBrowser } from "./browser.mjs";

const original =
  [
    { type: "session_meta", payload: { id: "sample" } },
    {
      type: "response_item",
      payload: { type: "web_search_call", action: { type: "search", query: "Example query" } },
    },
    {
      type: "response_item",
      payload: { type: "function_call", name: "docs__search", call_id: "lookup", arguments: "{}" },
    },
    {
      type: "response_item",
      payload: { type: "function_call_output", call_id: "lookup", output: "Full result" },
    },
  ]
    .map((record) => JSON.stringify(record))
    .join("\n") + "\n";

test("the React browser preview uses the desktop history worker", async (t) => {
  const home = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "studio-browser-")));
  const file = path.join(home, "sessions", "sample.jsonl");
  fs.mkdirSync(path.dirname(file));
  fs.writeFileSync(file, original);
  fs.utimesSync(file, 1, 1);
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  const studio = await startBrowser({
    CODEX_HOME: home,
    CONTEXT_STUDIO_BACKUP_DIR: path.join(home, "backups"),
  });
  t.after(studio.close);
  const request = { path: file };

  await t.test("serves the Vite renderer and restricts history access", async () => {
    const html = await (await fetch(studio.url)).text();
    assert.match(html, /@vite\/client/);
    assert.match(html, /main\.tsx/);
    const untrusted = await fetch(`${studio.url}/api/studio`, {
      method: "POST",
      body: JSON.stringify({ method: "rollouts" }),
    });
    assert.equal(untrusted.status, 403);
    const outside = path.join(home, "outside.jsonl");
    fs.writeFileSync(outside, original);
    await assert.rejects(studio.open({ path: outside }), /session path/i);
    await assert.rejects(studio.save({ ...request, patches: 42 }), /invalid arguments/i);
    assert.equal(fs.readFileSync(file, "utf8"), original);
  });

  assert.equal((await studio.rollouts()).rollouts[0].path, file);
  const opened = await studio.open(request);
  const snapshot = { ...request, expectedHash: opened.hash };
  const output = opened.entries.find((entry) => entry.kind === "tool-output");
  assert.equal((await studio.entry({ ...snapshot, entryId: output.id })).text, "Full result");
  await assert.rejects(
    studio.entry({ ...request, entryId: output.id, expectedHash: "older-version" }),
    /History changed/,
  );

  await t.test("native activity is read-only and an unknown tool keeps its name", async () => {
    const [search] = opened.entries;
    assert.equal(search.toolActivity, "web_search");
    assert.equal(search.text, "Example query");
    assert.equal(search.editable, false);
    assert.equal(search.deletable, false);
    assert.equal(output.toolName, "docs__search");
    assert.equal(output.toolActivity, undefined);
    await assert.rejects(
      studio.save({ ...snapshot, patches: [], deletions: [search.id] }),
      /Unknown deletable entry/,
    );
    assert.equal(fs.readFileSync(file, "utf8"), original);
  });

  await t.test("manual backup leaves the source intact", async () => {
    const { backup } = await studio.createBackup(snapshot);
    assert.equal(backup.kind, "manual");
    assert.equal(fs.readFileSync(backup.dataPath, "utf8"), original);
    assert.equal(fs.readFileSync(file, "utf8"), original);
  });

  await t.test(
    "deletion checks the session, version and stored paths before removing anything",
    async () => {
      const [manual] = (await studio.backups(request)).backups;
      const selection = { ...request, threadId: opened.meta.threadId, backupId: manual.id };
      const remove = (overrides = {}) => studio.deleteBackup({ ...selection, ...overrides });
      await assert.rejects(remove({ threadId: "another" }), /conversation changed/i);
      await assert.rejects(remove({ backupId: "../sample" }), /invalid arguments/i);
      await assert.rejects(remove({ backupId: "missing" }), /unavailable/i);
      const meta = path.join(path.dirname(manual.dataPath), `${manual.id}.meta.json`);
      fs.writeFileSync(meta, JSON.stringify({ ...manual, dataPath: file }));
      await assert.rejects(remove(), /do not match/i);
      fs.writeFileSync(meta, JSON.stringify(manual));
      assert.equal(fs.readFileSync(file, "utf8"), original);
      assert.equal(fs.readFileSync(manual.dataPath, "utf8"), original);
      const result = await remove();
      assert.deepEqual(result.backups, []);
      assert.ok(!fs.existsSync(meta));
      assert.ok(!fs.existsSync(manual.dataPath));
      await assert.rejects(remove(), /unavailable/i);
    },
  );

  await t.test("versioned edits reject stale writes and restore the original", async () => {
    const edit = { ...snapshot, patches: [{ id: output.id, text: "Short" }], deletions: [] };
    const { summary } = await studio.save(edit);
    assert.equal(summary.entries[0].toolActivity, "web_search");
    assert.equal(fs.readFileSync(file, "utf8"), original.replace("Full result", "Short"));
    await assert.rejects(studio.save(edit), /RACE_DETECTED/);
    const { backups } = await studio.backups(request);
    const backupId = backups.find((backup) => backup.kind === "original").id;
    await studio.restore({
      ...request,
      threadId: opened.meta.threadId,
      expectedHash: summary.hash,
      backupId,
    });
    assert.equal(fs.readFileSync(file, "utf8"), original);
    const versions = (await studio.backups(request)).backups;
    const automatic = versions.find((version) => version.kind === "automatic");
    const result = await studio.deleteBackup({
      ...request,
      threadId: opened.meta.threadId,
      backupId: automatic.id,
    });
    assert.deepEqual(
      result.backups.map((version) => version.id),
      [backupId],
    );
    assert.equal(fs.readFileSync(file, "utf8"), original);
  });
});
