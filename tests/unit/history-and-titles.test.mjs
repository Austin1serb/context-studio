import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import zlib from "node:zlib";
import { createManualBackup, restoreBackup } from "../../src/main/history/backups.mjs";
import { discoverRollouts } from "../../src/main/history/discovery.mjs";
import { parseJsonl, readRollout, safeSave } from "../../src/main/history/rollout.mjs";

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

test("a reverted thread protects the referenced file even when all segments share one thread ID", (t) => {
  const { root } = workspace(t);
  const threadId = "019b672b-0123-7000-8000-000000000001";
  const sourceId = "019b672b-0123-7000-8000-000000000002";
  const headId = "019b672b-0123-7000-8000-000000000003";
  const segment = (id) => path.join(root, "sessions", `rollout-2026-01-01T10-00-00-${threadId}_${id}.jsonl`);
  const filePath = segment(sourceId);
  const text = fixture({ ...base, thread_id: threadId }, 87, threadId);
  fs.writeFileSync(filePath, text);
  const current = readRollout(filePath);
  assert.equal(current.summary.sharedRange, null);
  const bytes = Buffer.byteLength(text.split("\n").slice(0, 3).join("\n") + "\n");
  const ref = { thread_id: sourceId, end_ordinal_exclusive: 90, end_byte_offset: bytes };
  fs.writeFileSync(segment(headId), fixture(ref, 90, threadId));
  const summary = readRollout(filePath).summary;
  assert.equal(summary.sharedRange?.cutoff, 90);
  assert.deepEqual(discoverRollouts().find(row => row.path === filePath).sharedRange, summary.sharedRange);
  assert.equal(readRollout(segment(headId)).summary.sharedRange, null);
  assert.ok(summary.entries[0].sharedLocked && !summary.entries[0].editable && !summary.entries[0].deletable);
  const request = { filePath, expectedHash: current.hash, quietPeriodMs: 0 };
  const patches = [{ id: current.summary.entries[0].id, text: "Longer replacement" }];
  assert.throws(() => safeSave({ ...request, patches }), { code: "SHARED_HISTORY" });
  const buffer = Buffer.from(text.replace("Keep this", "Incorrect"));
  const backup = createManualBackup({ sourcePath: filePath, buffer, threadId });
  assert.throws(() => restoreBackup({ ...request, threadId, backupId: backup.id }), { code: "SHARED_HISTORY" });
  assert.equal(fs.readFileSync(filePath, "utf8"), text);
});

test("archived compressed dependents also protect against a conflicting restore", { skip: !zlib.zstdCompressSync }, (t) => {
  const { root, filePath, current, save, id } = workspace(t);
  const inherited = { thread_id: "sample", end_ordinal_exclusive: 91, end_byte_offset: 300 };
  fs.writeFileSync(path.join(root, "archived_sessions", "child.jsonl.zst"), zlib.zstdCompressSync(Buffer.from(fixture(inherited, 91, "child"))));
  assert.ok(readRollout(filePath).summary.entries[0].sharedLocked);
  const buffer = Buffer.from(fixture().replace("Keep this", "Different"));
  const backup = createManualBackup({ sourcePath: filePath, buffer, threadId: "sample" });
  assert.throws(() => restoreBackup({ filePath, expectedHash: current.hash, threadId: "sample", backupId: backup.id }), { code: "SHARED_HISTORY" });
  assert.throws(() => save([], [id("tool")]), { code: "SHARED_HISTORY" });
  assert.equal(fs.readFileSync(filePath, "utf8"), fixture());
});

test("sidebar distinguishes forks, inherited history and same-thread continuations", (t) => {
  const { root, filePath } = workspace(t);
  const childPath = path.join(root, "sessions", "child.jsonl");
  const source = () => discoverRollouts().find((item) => item.path === filePath);
  assert.equal(source().inheritsHistory, true);
  assert.equal(source().isFork, false);
  assert.equal(source().sharedRange, null);
  const ref = { thread_id: "sample", end_ordinal_exclusive: 90, end_byte_offset: 0 };
  fs.writeFileSync(childPath, fixture(ref, 90, "child").replace('"id":"child"', '"id":"child","forked_from_id":"sample"'));
  const fork = discoverRollouts().find((item) => item.path === childPath);
  assert.ok(fork.isFork && fork.inheritsHistory && !fork.sharedRange);
  assert.deepEqual(source().sharedRange, readRollout(filePath).summary.sharedRange);
  assert.equal(source().sharedRange.cutoff, 90);
  fs.unlinkSync(childPath);
  assert.equal(source().sharedRange, null);
  fs.writeFileSync(filePath, fixture({ ...base, thread_id: "sample" }));
  assert.ok(!source().isFork && !source().inheritsHistory && !source().sharedRange);
});

test("a shared tool call blocks deletion but its local output can still be edited", (t) => {
  const { root, filePath, save, id } = workspace(t);
  const ref = { thread_id: "sample", end_ordinal_exclusive: 91, end_byte_offset: 0 };
  fs.writeFileSync(path.join(root, "archived_sessions", "child.jsonl"), fixture(ref, 91, "child"));
  const [user, tool, assistant] = readRollout(filePath).summary.entries;
  assert.ok(user.sharedLocked && !user.editable && !user.deletable);
  assert.ok(tool.sharedDeleteLocked && tool.editable && !tool.deletable);
  assert.ok(assistant.editable && assistant.deletable);
  const { summary } = save([{ id: id("tool"), text: "Local result" }]);
  assert.equal(summary.entries[1].text, "Local result");
  assert.ok(summary.entries[0].sharedLocked);
});

test("locks include linked display events and their compacted copies", (t) => {
  const { root, filePath } = workspace(t);
  const lines = fixture().trim().split("\n").map(JSON.parse);
  lines[1].payload = { type: "user_message", message: "Keep this" };
  lines.push({ ordinal: 94, type: "compacted", payload: { message: "", replacement_history: [lines[2].payload] } });
  fs.writeFileSync(filePath, lines.map(line => JSON.stringify(line)).join("\n") + "\n");
  const ref = { thread_id: "sample", end_ordinal_exclusive: 89, end_byte_offset: 0 };
  fs.writeFileSync(path.join(root, "sessions", "child.jsonl"), fixture(ref, 89, "child"));
  const users = readRollout(filePath).summary.entries.filter(entry => entry.role === "user");
  assert.equal(users.length, 2);
  assert.ok(users.every(entry => entry.sharedLocked && !entry.editable && !entry.deletable));
});

test("byte boundaries handle blank lines and UTF-8, and unreadable headers fail closed", (t) => {
  const { root, filePath } = workspace(t);
  const source = fixture().replace("Keep this", "🌲").replace("\n", "\n\n");
  fs.writeFileSync(filePath, source);
  const bytes = Buffer.byteLength(source.split("\n").slice(0, 4).join("\n") + "\n");
  const ref = { thread_id: "sample", end_ordinal_exclusive: 88, end_byte_offset: bytes };
  const child = path.join(root, "sessions", "child.jsonl");
  fs.writeFileSync(child, fixture(ref, 88, "child"));
  const [user, tool] = readRollout(filePath).summary.entries;
  assert.ok(user.sharedLocked && tool.deletable);
  fs.writeFileSync(child, "{");
  const summary = readRollout(filePath).summary;
  assert.ok(summary.historyError && summary.entries.every(entry => !entry.editable && !entry.deletable));
  assert.throws(() => safeSave({ filePath, expectedHash: summary.hash, patches: [{ id: tool.id, text: "x" }], quietPeriodMs: 0 }), { code: "SHARED_HISTORY" });
});

test("oversized headers stay in sync and out-of-range dependencies lock the entire file", (t) => {
  const { root, filePath } = workspace(t);
  const ref = { thread_id: "sample", end_ordinal_exclusive: 95, end_byte_offset: 0 };
  fs.writeFileSync(filePath, fixture().replace('"id":"sample"', '"id":"sample","padding":"' + "x".repeat(300000) + '"'));
  fs.writeFileSync(path.join(root, "sessions", "child.jsonl"), fixture(ref, 95, "child"));
  const summary = readRollout(filePath).summary;
  const row = discoverRollouts().find(item => item.threadId === "sample");
  assert.deepEqual(row.sharedRange, summary.sharedRange);
  assert.match(summary.historyError, /extends beyond/);
  assert.ok(summary.entries.every(entry => entry.sharedLocked && !entry.editable && !entry.deletable));
});

test("a restore cannot change which history segment a session inherits", (t) => {
  const { filePath, current } = workspace(t);
  const buffer = Buffer.from(fixture({ ...base, thread_id: "other" }));
  const backup = createManualBackup({ sourcePath: filePath, buffer, threadId: "sample" });
  assert.throws(() => restoreBackup({ filePath, expectedHash: current.hash, threadId: "sample", backupId: backup.id }), { code: "HISTORY_BASE_MISMATCH" });
  assert.equal(fs.readFileSync(filePath, "utf8"), fixture());
});

test("sidebar uses the indexed segment before sorting and limiting, even after a revert", async (t) => {
  const { DatabaseSync } = await import("node:sqlite");
  const { root, filePath } = workspace(t);
  const db = new DatabaseSync(path.join(root, "state_5.sqlite"));
  t.after(() => db.close());
  db.exec("CREATE TABLE threads(id PRIMARY KEY, rollout_path, title)");
  const add = db.prepare("INSERT INTO threads VALUES (?, ?, 'Same title')");
  const other = path.join(root, "sessions", "other.jsonl");
  const fork = path.join(root, "sessions", "fork.jsonl");
  fs.writeFileSync(other, fixture());
  fs.writeFileSync(fork, fixture(base, 87, "fork").replace('"id":"fork"', '"id":"fork","forked_from_id":"sample"'));
  add.run("sample", filePath);
  add.run("fork", fork);
  fs.utimesSync(other, 300, 300);
  fs.utimesSync(fork, 200, 200);
  fs.utimesSync(filePath, 100, 100);

  const items = discoverRollouts({ limit: 2 });
  assert.deepEqual(items.map(item => item.path), [fork, filePath]);
  assert.equal(items[0].isFork, true);
  assert.equal(items[0].title, items[1].title);
  assert.ok(items.every(item => item.isCurrentSegment));
  db.prepare("UPDATE threads SET rollout_path = ? WHERE id = 'sample'").run(other);
  assert.deepEqual(discoverRollouts().map(item => item.path), [other, fork]);
  assert.equal(fs.readFileSync(filePath, "utf8"), fixture());
});

test("sidebar retains files when the active segment cannot be verified", async (t) => {
  const { DatabaseSync } = await import("node:sqlite");
  const { root, filePath } = workspace(t);
  const other = path.join(root, "sessions", "other.jsonl");
  fs.writeFileSync(other, fixture());
  const check = () => {
    const items = discoverRollouts();
    assert.deepEqual(new Set(items.map(item => item.path)), new Set([filePath, other]));
    assert.ok(items.every(item => !item.isCurrentSegment));
  };
  check();
  const db = new DatabaseSync(path.join(root, "state_5.sqlite"));
  t.after(() => db.close());
  db.exec("CREATE TABLE threads(id, rollout_path); INSERT INTO threads VALUES ('sample', NULL)");
  check();
  db.prepare("UPDATE threads SET rollout_path = ?").run(path.join(root, "sessions", "missing.jsonl"));
  check();
  db.prepare("UPDATE threads SET id = 'unrelated', rollout_path = ?").run(filePath);
  check();
  db.exec("UPDATE threads SET id = 'sample'");
  db.prepare("INSERT INTO threads VALUES ('sample', ?)").run(other);
  check();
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
