import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import zlib from "node:zlib";
import { discoverRollouts } from "../lib/discovery.mjs";
import { parseJsonl, readRollout, safeSave } from "../lib/rollout.mjs";
import { createManualBackup, restoreBackup } from "../lib/backups.mjs";

const base = { thread_id: "prior", end_ordinal_exclusive: 87, end_byte_offset: 1500 };
function fixture(history = base, start = 87, id = "sample") {
  const lines = [
    ["session_meta", { id, history_mode: "paginated", history_base: history }],
    ["event_msg", { type: "task_started", turn_id: "turn" }],
    ["response_item", { type: "message", role: "user", content: [{ type: "input_text", text: "Keep this" }] }],
    ["response_item", { type: "function_call", name: "read_file", arguments: "{}", call_id: "call" }],
    ["response_item", { type: "function_call_output", call_id: "call", output: "Drop this" }],
    ["response_item", { type: "message", role: "assistant", content: [{ type: "output_text", text: "Answer" }] }],
    ["event_msg", { type: "task_complete", turn_id: "turn" }],
  ];
  return lines.map(([type, payload], index) => JSON.stringify({ ordinal: start + index, type, payload })).join("\n") + "\n";
}

function workspace(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "studio-history-"));
  const previous = process.env.CODEX_HOME;
  const previousBackups = process.env.CONTEXT_STUDIO_BACKUP_DIR;
  process.env.CONTEXT_STUDIO_BACKUP_DIR = path.join(root, "backups");
  process.env.CODEX_HOME = root;
  t.after(() => {
    if (previous === undefined) delete process.env.CODEX_HOME;
    else process.env.CODEX_HOME = previous;
    if (previousBackups === undefined) delete process.env.CONTEXT_STUDIO_BACKUP_DIR;
    else process.env.CONTEXT_STUDIO_BACKUP_DIR = previousBackups;
    fs.rmSync(root, { recursive: true, force: true });
  });
  fs.mkdirSync(path.join(root, "sessions"));
  fs.mkdirSync(path.join(root, "archived_sessions"));
  const filePath = path.join(root, "sessions", "sample.jsonl");
  fs.writeFileSync(filePath, fixture());
  const current = readRollout(filePath);
  const id = (role) => current.document.entries.find((entry) => entry.role === role).id;
  const save = (patches, deletions = []) => safeSave({ filePath, expectedHash: current.hash, patches, deletions, quietPeriodMs: 0 });
  return { root, filePath, current, id, save };
}

test("only the declared history boundary allows a nonzero initial ordinal", () => {
  const check = (text) => parseJsonl(Buffer.from(text)).validation;
  assert.equal(check(fixture()).ok, true);
  assert.equal(check(fixture(null, 0)).ok, true);
  assert.equal(check(fixture(null)).ok, false);
  assert.equal(check(fixture(base, 88)).ok, false);
  assert.equal(check(fixture({ ...base, thread_id: "sample" })).ok, true);
  for (const n of [-1, 1.5, "87", null, Number.MAX_SAFE_INTEGER + 1]) {
    assert.equal(check(fixture({ ...base, end_ordinal_exclusive: n })).issues[0].code, "invalid-history-base");
  }
  const broken = check(fixture().replace('"ordinal":90', '"ordinal":91'));
  assert.equal(broken.issues[0].code, "invalid-ordinal");
  assert.equal(broken.issues[0].line, 4);
});

test("editing and dropping a tool pair preserve the inherited prefix and sequence", (t) => {
  const { filePath, save, id } = workspace(t);
  save([{ id: id("user"), text: "Revised" }], [id("tool")]);
  const result = readRollout(filePath);
  assert.equal(result.document.validation.ok, true);
  assert.deepEqual(result.document.meta.historyBase, base);
  assert.deepEqual(result.document.records.map((r) => r.value.ordinal), [87, 88, 89, 90, 91]);
  assert.match(result.buffer.toString(), /Revised/);
  assert.doesNotMatch(result.buffer.toString(), /Drop this|read_file/);
});

test("unchanged prefixes allow edits after the shared boundary only", (t) => {
  const { root, filePath, save, id } = workspace(t);
  const bytes = Buffer.byteLength(fixture().split("\n").slice(0, 3).join("\n") + "\n");
  const inherited = { thread_id: "sample", end_ordinal_exclusive: 90, end_byte_offset: bytes };
  fs.writeFileSync(path.join(root, "sessions", "child.jsonl"), fixture(inherited, 90, "child"));
  assert.throws(() => save([{ id: id("user"), text: "Change me" }]), { code: "SHARED_HISTORY" });
  assert.equal(fs.readFileSync(filePath, "utf8"), fixture());
  save([], [id("tool")]);
  assert.equal(readRollout(filePath).document.validation.ok, true);
});

test("archived compressed dependents also protect against a conflicting restore", { skip: !zlib.zstdCompressSync }, (t) => {
  const { root, filePath, current, save, id } = workspace(t);
  const inherited = { thread_id: "sample", end_ordinal_exclusive: 91, end_byte_offset: 300 };
  fs.writeFileSync(path.join(root, "archived_sessions", "child.jsonl.zst"), zlib.zstdCompressSync(Buffer.from(fixture(inherited, 91, "child"))));
  const buffer = Buffer.from(fixture().replace("Keep this", "Different"));
  const backup = createManualBackup({ sourcePath: filePath, buffer, threadId: "sample" });
  assert.throws(() => restoreBackup({ filePath, expectedHash: current.hash, threadId: "sample", backupId: backup.id }), { code: "SHARED_HISTORY" });
  assert.throws(() => save([], [id("tool")]), { code: "SHARED_HISTORY" });
  assert.equal(fs.readFileSync(filePath, "utf8"), fixture());
});

test("a restore cannot change which history segment a session inherits", (t) => {
  const { filePath, current } = workspace(t);
  const buffer = Buffer.from(fixture({ ...base, thread_id: "other" }));
  const backup = createManualBackup({ sourcePath: filePath, buffer, threadId: "sample" });
  assert.throws(() => restoreBackup({ filePath, expectedHash: current.hash, threadId: "sample", backupId: backup.id }), { code: "HISTORY_BASE_MISMATCH" });
  assert.equal(fs.readFileSync(filePath, "utf8"), fixture());
});

for (const withName of [true, false]) {
  test("sidebar titles " + (withName ? "prefer the saved name and reflect renames" : "support older databases"), async (t) => {
    const { root } = workspace(t);
    const sqlite = await import("node:sqlite").catch(() => null);
    if (!sqlite) return t.skip("node:sqlite unavailable");
    const db = new sqlite.DatabaseSync(path.join(root, "state_5.sqlite"));
    t.after(() => db.close());
    db.exec("CREATE TABLE threads(id, title, first_user_message); INSERT INTO threads VALUES ('sample','Fallback','Prompt')");
    if (withName) db.exec("ALTER TABLE threads ADD COLUMN name; UPDATE threads SET name='Fix <dialog> layout'");
    const title = () => discoverRollouts()[0].title;
    assert.equal(title(), withName ? "Fix <dialog> layout" : "Fallback");
    if (withName) {
      db.exec("UPDATE threads SET name='Renamed'");
      assert.equal(title(), "Renamed");
      db.exec("UPDATE threads SET name='  '");
      assert.equal(title(), "Fallback");
    }
    db.exec("UPDATE threads SET title=''");
    assert.equal(title(), "Prompt");
  });
}
