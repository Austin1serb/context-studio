import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createInterface } from "node:readline";
import test from "node:test";
import { fileURLToPath } from "node:url";

const server = fileURLToPath(new URL("../server.mjs", import.meta.url));
const original = [
  { type: "session_meta", payload: { id: "sample" } },
  { type: "response_item", payload: { type: "function_call", name: "docs__search", call_id: "lookup", arguments: "{}" } },
  { type: "response_item", payload: { type: "function_call_output", call_id: "lookup", output: "Full result" } },
].map(record => JSON.stringify(record)).join("\n") + "\n";

async function start(t, edit = false) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "studio-server-"));
  const file = path.join(home, "sessions", "sample.jsonl");
  fs.mkdirSync(path.dirname(file));
  fs.writeFileSync(file, original);
  fs.utimesSync(file, 1, 1);
  const env = { ...process.env, CODEX_HOME: home, CONTEXT_STUDIO_PORT: "0",
    CONTEXT_STUDIO_BACKUP_DIR: path.join(home, "backups") };
  delete env.CONTEXT_STUDIO_ALLOW_DIRECT_WRITE;
  if (edit) env.CONTEXT_STUDIO_ALLOW_DIRECT_WRITE = "1";
  const child = spawn(process.execPath, [server], { env, stdio: ["ignore", "pipe", "inherit"] });
  t.after(async () => {
    if (child.exitCode === null && child.signalCode === null) {
      const exited = once(child, "exit");
      child.kill();
      await exited;
    }
    fs.rmSync(home, { recursive: true, force: true });
  });
  const lines = createInterface({ input: child.stdout });
  const [line] = await once(lines, "line", { signal: AbortSignal.timeout(5000) });
  const url = line.match(/http:\/\/127\.0\.0\.1:\d+/)[0];
  async function api(route, payload, status = 200) {
    const response = await fetch(url + "/api/" + route, payload && {
      method: "POST", headers: { "Content-Type": "application/json", Origin: url },
      body: JSON.stringify({ path: file, ...payload }),
    });
    const data = await response.json();
    assert.equal(response.status, status, data.error?.message);
    return data;
  }
  const opened = await api("open", {});
  return { api, file, opened };
}

test("preview is the default and the server refuses saves and restores", async (t) => {
  const { api, file, opened } = await start(t);
  assert.equal((await api("config")).directWriteEnabled, false);
  for (const route of ["save", "restore"]) {
    const result = await api(route, { expectedHash: opened.hash, patches: [] }, 400);
    assert.equal(result.error.code, "PREVIEW_ONLY");
  }
  assert.equal(fs.readFileSync(file, "utf8"), original);
});

test("preview can inspect and back up a session without changing it", async (t) => {
  const { api, file, opened } = await start(t);
  assert.equal((await api("rollouts")).rollouts[0].path, file);
  const { backup } = await api("backups", { expectedHash: opened.hash });
  assert.equal(backup.kind, "manual");
  assert.equal(fs.readFileSync(backup.dataPath, "utf8"), original);
  assert.equal(fs.readFileSync(file, "utf8"), original);
});

test("offline editing saves tool text, rejects a stale request and restores the original", async (t) => {
  const { api, file, opened } = await start(t, true);
  assert.equal((await api("config")).directWriteEnabled, true);
  const [output] = opened.entries;
  assert.equal(output.kind, "tool-output");
  const edit = { expectedHash: opened.hash, patches: [{ id: output.id, text: "Short" }] };
  const { summary } = await api("save", edit);
  assert.equal(fs.readFileSync(file, "utf8"), original.replace("Full result", "Short"));
  assert.equal((await api("save", edit, 409)).error.code, "RACE_DETECTED");
  const { backups } = await api("backups?path=" + encodeURIComponent(file));
  assert.equal(backups[0].kind, "original");
  await api("restore", { threadId: opened.meta.threadId, expectedHash: summary.hash, backupId: backups[0].id });
  assert.equal(fs.readFileSync(file, "utf8"), original);
});
