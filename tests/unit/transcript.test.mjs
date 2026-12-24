import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { ensureOriginalBackup, listBackups, removeBackupFiles, restoreBackup } from "../../src/main/history/backups.mjs";
import { applyDeletions, applyPatches, parseJsonl, readRollout, safeSave } from "../../src/main/history/rollout.mjs";

const { DatabaseSync } = await import("node:sqlite").catch(() => ({}));
const indexed = DatabaseSync ? test : test.skip;
const physical = "12345678-1234-4123-8123-123456789abc";

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "studio-sync-"));
  const sessions = path.join(root, "sessions");
  fs.mkdirSync(sessions);
  for (const name of ["CODEX_HOME", "CONTEXT_STUDIO_BACKUP_DIR"]) {
    const original = process.env[name];
    process.env[name] = name === "CODEX_HOME" ? root : path.join(root, "backups");
    t.after(() => {
      if (original == null) delete process.env[name];
      else process.env[name] = original;
    });
  }
  const filePath = path.join(sessions, "rollout-test-chat_" + physical + ".jsonl");
  const db = new DatabaseSync(path.join(root, "thread_history_1.sqlite"));
  t.after(() => { db.close(); fs.rmSync(root, { recursive: true, force: true }); });
  db.exec("CREATE TABLE thread_history_projection_state(thread_id PRIMARY KEY,next_rollout_byte_offset,next_rollout_ordinal,items_revision,items_revision_byte_offset);" +
    "CREATE TABLE thread_items(thread_id,turn_id,item_id,rollout_ordinal,updated_at_ordinal,item_json,UNIQUE(thread_id,rollout_ordinal));" +
    "CREATE TABLE thread_turns(thread_id,turn_id,rollout_ordinal,rollout_byte_offset,rollout_end_ordinal,rollout_end_byte_offset,first_user_item_id,final_agent_item_id,UNIQUE(thread_id,rollout_ordinal));" +
    "CREATE TABLE thread_realtime_items(thread_id);" +
    "INSERT INTO thread_history_projection_state VALUES('chat',0,0,'other',0)");
  let data = "", ordinal = 20;
  const add = (type, payload) => { data += JSON.stringify({ type, payload, ordinal: ordinal++ }) + "\r\n"; };
  add("session_meta", { id: "chat", history_mode: "paginated",
    history_base: { thread_id: "prior", end_ordinal_exclusive: ordinal, end_byte_offset: 123 } });
  let boundary;
  for (const turn_id of ["a", "b"]) {
    const start = ordinal, offset = Buffer.byteLength(data);
    const event = (type, fields) => add("event_msg", { type, turn_id, ...fields });
    const completed = (type, id, fields, display) => {
      db.prepare("INSERT INTO thread_items VALUES(?,?,?,?,?,?)").run(physical, turn_id, id, ordinal, ordinal,
        JSON.stringify({ type: type[0].toLowerCase() + type.slice(1), id, ...display }));
      event("item_completed", { item: { type, id, ...fields } });
    };
    const content = [{ type: "text", text: "question", text_elements: [] }];
    event("task_started");
    add("response_item", { type: "message", role: "user", id: "raw", content: [{ type: "input_text", text: "question" }] });
    completed("UserMessage", "user", { content }, { content });
    if (turn_id === "a") {
      completed("Reasoning", "thought", { summary_text: ["summary"] }, { summary: ["summary"] });
      add("response_item", { type: "reasoning", id: "thought", summary: [] });
      add("response_item", { type: "function_call", name: "exec_command", call_id: "cmd", arguments: "{}" });
      completed("CommandExecution", "cmd", { aggregated_output: "log" }, { aggregatedOutput: "log" });
      add("response_item", { type: "function_call_output", call_id: "cmd", output: "Output:\nlog" });
    }
    completed("AgentMessage", "reply", { content: [{ type: "Text", text: "answer" }] }, { text: "answer" });
    if (turn_id === "a") boundary = { thread_id: physical, end_ordinal_exclusive: ordinal, end_byte_offset: Buffer.byteLength(data) };
    add("response_item", { type: "message", role: "assistant", id: "reply", content: [{ type: "output_text", text: "answer" }] });
    event("task_complete", { last_agent_message: "answer" });
    db.prepare("INSERT INTO thread_turns VALUES(?,?,?,?,?,?,?,?)").run(physical, turn_id, start, offset, ordinal - 1, Buffer.byteLength(data), "user", "reply");
  }
  fs.writeFileSync(filePath, data);
  db.prepare("INSERT INTO thread_history_projection_state VALUES(?,?,?,?,?)")
    .run(physical, Buffer.byteLength(data), ordinal, "initial", Buffer.byteLength(data));
  const read = () => readRollout(filePath);
  const id = (role, turn = "a") => read().summary.entries.find(e => e.turnId === turn && e.role === role).id;
  let backup;
  const save = (patches, deletions = []) => safeSave({ filePath, expectedHash: read().hash, patches, deletions,
    quietPeriodMs: 0, backupWriter(args) { backup = ensureOriginalBackup(args); return backup.dataPath; } });
  const restore = () => restoreBackup({ filePath, expectedHash: read().hash, threadId: "chat", backupId: backup.id });
  return { db, read, save, id, restore, sessions, boundary };
}

indexed("deleting an indexed original removes its snapshot and leaves live history intact", t => {
  const { db, read, save, id } = fixture(t);
  save([{ id: id("user"), text: "kept" }]);
  const live = read().hash;
  const transcript = () => db.prepare("SELECT item_json FROM thread_items ORDER BY rollout_ordinal").all();
  const rows = transcript();
  const [original] = listBackups("chat");
  assert.equal(original.kind, "original");
  const snapshot = `${original.dataPath}.index.json`;
  assert.ok(fs.existsSync(snapshot));
  removeBackupFiles({ threadId: "chat", id: original.id });
  assert.ok(!fs.existsSync(original.dataPath));
  assert.ok(!fs.existsSync(snapshot));
  assert.deepEqual(listBackups("chat"), []);
  assert.equal(read().hash, live);
  assert.deepEqual(transcript(), rows);
});

indexed("syncs edits and whole deletions, moves later turns by UTF-8 bytes and restores the segment", t => {
  const { db, read, save, id, restore } = fixture(t);
  const items = () => db.prepare("SELECT * FROM thread_items ORDER BY rollout_ordinal").all();
  const original = read(), rows = items();
  const result = save([{ id: id("user"), text: "new 🐇" }, { id: id("assistant"), text: "updated" },
    { id: id("tool"), text: "short" }], [id("reasoning")]);
  assert.equal(result.synced, true);
  assert.equal(JSON.parse(items()[0].item_json).content[0].text, "new 🐇");
  assert.equal(JSON.parse(items()[1].item_json).aggregatedOutput, "short");
  assert.equal(JSON.parse(items()[2].item_json).text, "updated");
  assert.equal(JSON.parse(items()[4].item_json).text, "answer");
  assert.match(read().buffer.toString(), /"last_agent_message":"updated"/);
  save([], [id("user"), id("assistant"), id("tool")]);
  assert.doesNotMatch(read().buffer.toString(), /new 🐇|updated|function_call|thought|CommandExecution/);
  assert.deepEqual(items().map(i => i.turn_id), ["b", "b"]);
  const [a, b] = db.prepare("SELECT * FROM thread_turns ORDER BY rollout_ordinal").all();
  assert.equal(a.first_user_item_id, null);
  assert.equal(a.final_agent_item_id, null);
  assert.equal(a.rollout_end_byte_offset, b.rollout_byte_offset);
  const { buffer } = read();
  assert.equal(JSON.parse(buffer.subarray(b.rollout_byte_offset).toString().split("\n")[0]).ordinal, b.rollout_ordinal);
  assert.equal(b.rollout_end_byte_offset, buffer.length);
  assert.equal(db.prepare("SELECT items_revision FROM thread_history_projection_state WHERE thread_id='chat'").get().items_revision, "other");
  restore();
  assert.deepEqual(read().buffer, original.buffer);
  assert.deepEqual(items(), rows);
});

indexed("locks local cards linked to shared events and syncs the unshared turn", t => {
  const { sessions, boundary, read, id, save } = fixture(t);
  fs.writeFileSync(path.join(sessions, "child.jsonl"), JSON.stringify({ type: "session_meta", payload: { id: "child", history_base: boundary } }));
  const before = read();
  assert.equal(before.summary.entries.find(e => e.id === id("assistant")).sharedLocked, true);
  assert.throws(() => save([], [id("assistant")]), { code: "SHARED_HISTORY" });
  save([{ id: id("assistant", "b"), text: "local" }]);
  assert.deepEqual(read().buffer.subarray(0, boundary.end_byte_offset), before.buffer.subarray(0, boundary.end_byte_offset));
});

indexed("refuses ambiguous user message matches within one turn", t => {
  const { read } = fixture(t);
  const lines = read().buffer.toString().trim().split("\r\n").map(line => JSON.parse(line));
  lines.splice(3, 0, { ...lines[2], payload: { ...lines[2].payload, id: "second" } });
  const buffer = Buffer.from(lines.map((line, n) => JSON.stringify({ ...line, ordinal: n + 20 })).join("\n"));
  const doc = parseJsonl(buffer);
  const id = doc.entries[0].id;
  assert.throws(() => applyPatches(doc, [{ id, text: "edited" }]), /uniquely match/);
  assert.throws(() => applyDeletions(parseJsonl(buffer), [id]), /uniquely match/);
});

indexed("stale checkpoints and failed index writes leave both stores unchanged", t => {
  const { db, read, id, save } = fixture(t);
  const before = read();
  db.exec("CREATE TRIGGER fail BEFORE UPDATE ON thread_history_projection_state BEGIN SELECT RAISE(ABORT,'blocked'); END");
  assert.throws(() => save([], [id("user")]), /blocked/);
  db.exec("DROP TRIGGER fail; UPDATE thread_history_projection_state SET next_rollout_byte_offset=1");
  assert.throws(() => save([], [id("user")]), { code: "TRANSCRIPT_MISMATCH" });
  assert.equal(read().hash, before.hash);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM thread_items").get().n, 6);
});
