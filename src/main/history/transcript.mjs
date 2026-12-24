import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { isDeepStrictEqual } from "node:util";
import { codexHome } from "./home.mjs";
import { replaceFileVerified } from "./safe-replace.mjs";
import { checkSharedHistory, rolloutId } from "./shared-history.mjs";

function requireMatch(ok, reason = "The local transcript is out of sync with the session file.") {
  if (!ok) throw Object.assign(new Error(reason), { code: "TRANSCRIPT_MISMATCH" });
}

function openIndex(document, file, readOnly) {
  if (document.meta.historyMode !== "paginated") return null;
  const home = codexHome();
  const dbPath = path.join(home, "thread_history_1.sqlite");
  if (!fs.existsSync(dbPath)) {
    requireMatch(!document.records.some(r => r.value?.payload?.type === "item_completed"),
      "The Codex transcript database is missing. Cannot sync this session.");
    return null;
  }
  const local = ["sessions", "archived_sessions"].some(dir =>
    path.resolve(file).startsWith(path.join(home, dir) + path.sep));
  requireMatch(local, "Cannot sync a session outside the selected Codex home.");
  const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite");
  const statePath = path.join(home, "state_5.sqlite");
  if (fs.existsSync(statePath)) {
    const state = new DatabaseSync(statePath, { readOnly: true });
    try {
      const row = state.prepare("SELECT rollout_path FROM threads WHERE id=?").get(document.meta.threadId);
      requireMatch(row && fs.realpathSync(row.rollout_path) === fs.realpathSync(file),
        "Only the current history segment can be synced.");
    } finally { state.close(); }
  }
  return new DatabaseSync(dbPath, { readOnly });
}

const key = (turn, id) => JSON.stringify([turn, id]);

// Offsets count UTF-8 bytes, including line endings. Item updates may reuse an ID.
function positions(document, buffer) {
  const turns = new Map(), items = new Map();
  let offset = 0, next = 0;
  for (const { value } of document.records) {
    const start = offset;
    const lf = buffer.indexOf(10, start);
    offset = lf < 0 ? buffer.length : lf + 1;
    if (!value) continue;
    const { ordinal, payload: p } = value;
    next = ordinal + 1;
    if (value.type !== "event_msg" || !p?.turn_id) continue;
    if (p.type === "task_started") {
      turns.set(p.turn_id, { rollout_ordinal: ordinal, rollout_byte_offset: start });
    } else if (["task_complete", "turn_aborted"].includes(p.type)) {
      const turn = turns.get(p.turn_id);
      requireMatch(turn);
      Object.assign(turn, { rollout_end_ordinal: ordinal, rollout_end_byte_offset: offset });
    } else if (p.type === "item_completed") {
      const id = key(p.turn_id, p.item.id);
      items.set(id, { first: items.get(id)?.first ?? ordinal, last: ordinal, item: p.item });
    }
  }
  return { items, turns, next };
}

function checkRows(rows, pos, id) {
  requireMatch(rows.thread_items.length === pos.items.size && rows.thread_turns.length === pos.turns.size);
  for (const row of rows.thread_items) {
    const item = pos.items.get(key(row.turn_id, row.item_id));
    requireMatch(row.thread_id === id && item && item.first === row.rollout_ordinal && item.last === row.updated_at_ordinal);
  }
  for (const row of rows.thread_turns) {
    const turn = pos.turns.get(row.turn_id);
    requireMatch(row.thread_id === id && turn && Object.entries(turn).every(([k, v]) => row[k] === v));
  }
}

function readRows(db, id, pos, size) {
  const state = db.prepare("SELECT * FROM thread_history_projection_state WHERE thread_id=?").get(id);
  requireMatch(state && state.next_rollout_byte_offset === size && state.next_rollout_ordinal === pos.next &&
    state.items_revision_byte_offset === size);
  requireMatch(!db.prepare("SELECT 1 FROM thread_realtime_items WHERE thread_id=? LIMIT 1").get(id),
    "Editing realtime transcripts is unsupported.");
  const rows = {
    thread_items: db.prepare("SELECT * FROM thread_items WHERE thread_id=? ORDER BY rollout_ordinal").all(id),
    thread_turns: db.prepare("SELECT * FROM thread_turns WHERE thread_id=? ORDER BY rollout_ordinal").all(id),
  };
  checkRows(rows, pos, id);
  return rows;
}

// Store only this segment's rows alongside the existing original/manual backup.
export function snapshotTranscript(document, file, buffer) {
  const db = openIndex(document, file, true);
  if (!db) return null;
  try {
    return readRows(db, rolloutId(file, document.meta.threadId), positions(document, buffer), buffer.length);
  } finally { db.close(); }
}

function editItem(row, old, item) {
  if (isDeepStrictEqual(old, item)) return row.item_json;
  const display = JSON.parse(row.item_json);
  requireMatch(display.id === item.id && item.type === old.type);
  if (item.type === "AgentMessage") {
    requireMatch(display.type === "agentMessage" && display.text === old.content[0].text);
    display.text = item.content[0].text;
  } else if (item.type === "UserMessage") {
    const text = content => content.find(c => typeof c.text === "string");
    const part = text(display.content);
    requireMatch(display.type === "userMessage" && part?.text === text(old.content).text);
    part.text = text(item.content).text;
    if (part.text_elements) part.text_elements = [];
  } else if (item.type === "CommandExecution") {
    requireMatch(display.type === "commandExecution" && display.aggregatedOutput === old.aggregated_output);
    display.aggregatedOutput = item.aggregated_output;
  } else if (item.type === "FunctionCallOutput") {
    requireMatch(display.type === "functionCallOutput" && display.output === old.output);
    display.output = item.output;
  } else requireMatch(false);
  return JSON.stringify(display);
}

function project(rows, before, after) {
  const thread_items = [];
  const firstUser = new Map(), finalAgent = new Map();
  for (const row of rows.thread_items) {
    const id = key(row.turn_id, row.item_id);
    const current = after.items.get(id);
    if (!current) continue;
    const { first, last, item } = current;
    if (item.type === "UserMessage" && !firstUser.has(row.turn_id)) firstUser.set(row.turn_id, item.id);
    if (item.type === "AgentMessage" && item.phase !== "commentary") finalAgent.set(row.turn_id, item.id);
    thread_items.push({ ...row, rollout_ordinal: first, updated_at_ordinal: last,
      item_json: editItem(row, before.items.get(id).item, item) });
  }
  const thread_turns = rows.thread_turns.map(row => {
    const keep = (id, fallback) => !id || after.items.has(key(row.turn_id, id)) ? id : fallback.get(row.turn_id) ?? null;
    return { ...row, ...after.turns.get(row.turn_id),
      first_user_item_id: keep(row.first_user_item_id, firstUser),
      final_agent_item_id: keep(row.final_agent_item_id, finalAgent) };
  });
  return { thread_items, thread_turns };
}

// Replace only changed rows. Free their unique ordinal slots before inserting.
function writeChanges(db, table, id, old, updated) {
  const byOrdinal = new Map(old.map(row => [row.rollout_ordinal, row]));
  const pending = [];
  for (const row of updated) {
    const previous = byOrdinal.get(row.rollout_ordinal);
    if (previous && JSON.stringify(previous) === JSON.stringify(row)) byOrdinal.delete(row.rollout_ordinal);
    else pending.push(row);
  }
  const remove = db.prepare("DELETE FROM " + table + " WHERE thread_id=? AND rollout_ordinal=?");
  for (const ordinal of byOrdinal.keys()) remove.run(id, ordinal);
  if (!pending.length) return;
  const columns = db.prepare("PRAGMA table_info(" + table + ")").all().map(c => c.name);
  const insert = db.prepare("INSERT INTO " + table + " VALUES (" + columns.map(() => "?").join(",") + ")");
  for (const row of pending) insert.run(...columns.map(k => row[k]));
}

export function replaceWithTranscript(current, document, buffer, tempPath, restoreRows) {
  checkSharedHistory(current, buffer);
  const replace = () => replaceFileVerified({ tempPath, targetPath: current.resolved });
  const db = openIndex(current.document, current.resolved, false);
  if (!db) {
    replace();
    return false;
  }
  let replaced = false;
  try {
    const id = rolloutId(current.resolved, current.document.meta.threadId);
    const before = positions(current.document, current.buffer);
    const after = positions(document, buffer);
    db.exec("BEGIN IMMEDIATE");
    const rows = readRows(db, id, before, current.buffer.length);
    requireMatch(restoreRows !== null, "This older backup lacks a transcript snapshot. Restore was cancelled.");
    const updated = restoreRows ?? project(rows, before, after);
    checkRows(updated, after, id);
    for (const table of ["thread_items", "thread_turns"]) writeChanges(db, table, id, rows[table], updated[table]);
    db.prepare("UPDATE thread_history_projection_state SET next_rollout_byte_offset=?, next_rollout_ordinal=?, " +
      "items_revision=hex(randomblob(16)), items_revision_byte_offset=? WHERE thread_id=?")
      .run(buffer.length, after.next, buffer.length, id);
    requireMatch(fs.readFileSync(current.resolved).equals(current.buffer), "The session changed during sync. Reload before saving.");
    replace();
    replaced = true;
    db.exec("COMMIT");
    return true;
  } catch (error) {
    if (db.isTransaction) db.exec("ROLLBACK");
    if (replaced && fs.readFileSync(current.resolved).equals(buffer)) {
      fs.writeFileSync(tempPath, current.buffer, { flag: "wx" });
      replace();
    }
    throw error;
  } finally { db.close(); }
}
