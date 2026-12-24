import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { codexHome } from "./home.mjs";
import { historyMetadata, indexHistory, readHeader, sharedRange } from "./shared-history.mjs";

export { codexHome };

let DatabaseSync = null;
try { ({ DatabaseSync } = createRequire(import.meta.url)("node:sqlite")); } catch {}

const fileCache = new Map();
let stateDb = null;
let openedPath;

function stateDatabase() {
  if (!DatabaseSync) return null;
  const dbPath = path.join(codexHome(), "state_5.sqlite");
  if (stateDb && openedPath === dbPath) return stateDb;
  stateDb?.close();
  stateDb = null;
  openedPath = dbPath;
  if (!fs.existsSync(dbPath)) return null;
  try { stateDb = new DatabaseSync(dbPath, { readOnly: true }); }
  catch { stateDb = null; }
  return stateDb;
}

function pathKey(value) {
  const resolved = path.resolve(value);
  return process.platform === "win32" ? resolved.toLowerCase() : resolved;
}

function threadMetadata() {
  const db = stateDatabase();
  if (!db) return { byPath: new Map(), byId: new Map(), parentByChild: new Map() };
  try {
    // Newer Codex builds keep the displayed name separate from the opening prompt.
    const columns = new Set(db.prepare("PRAGMA table_info(threads)").all().map(({ name }) => name));
    const fields = ["id", "rollout_path", "name", "title", "first_user_message", "thread_source", "source", "agent_nickname", "agent_path"];
    const rows = db.prepare(`SELECT ${fields.filter((key) => columns.has(key)).join(", ")} FROM threads`).all();
    const edges = db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='thread_spawn_edges'").get()
      ? db.prepare("SELECT parent_thread_id, child_thread_id, status FROM thread_spawn_edges").all() : [];
    return {
      byPath: new Map(rows.filter((row) => row.rollout_path).map((row) => [pathKey(row.rollout_path), row])),
      byId: new Map(rows.map((row) => [row.id, row])),
      parentByChild: new Map(edges.map((edge) => [edge.child_thread_id, { parentThreadId: edge.parent_thread_id, edgeStatus: edge.status }])),
    };
  } catch { return { byPath: new Map(), byId: new Map(), parentByChild: new Map() }; }
}

function cleanTitle(value) {
  const raw = String(value || "");
  const delegatedInput = raw.match(/<input>([\s\S]*?)<\/input>/i)?.[1];
  const text = String(delegatedInput || raw).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  return text ? (text.length > 72 ? `${text.slice(0, 72)}…` : text) : null;
}

function sourceParent(row) {
  if (!row?.source || typeof row.source !== "string" || !row.source.startsWith("{")) return null;
  try { return JSON.parse(row.source)?.subagent?.thread_spawn?.parent_thread_id ?? null; }
  catch { return null; }
}

function childDisplayTitle(row) {
  const nickname = cleanTitle(row?.agent_nickname) || "Subagent";
  const agentPath = String(row?.agent_path || "").replace(/^\/root\//, "");
  return agentPath ? `${nickname} · ${agentPath}` : nickname;
}

const SCAN_CHUNK_BYTES = 256 * 1024;
const LIFECYCLE_LINE_OVERLAP = 16 * 1024;

function parseSessionMeta(text) {
  for (const raw of text.split(/\r?\n/)) {
    if (!raw.includes('"session_meta"')) continue;
    try {
      const value = JSON.parse(raw);
      const payload = value.payload ?? value.item;
      if (value.type === "session_meta") return { ...historyMetadata(payload), cwd: payload?.cwd ?? null };
    } catch {}
  }
  return { threadId: null, cwd: null };
}

function lifecycleFromLine(raw) {
  if (!raw.includes('"task_started"') && !raw.includes('"task_complete"') && !raw.includes('"turn_aborted"')) return null;
  try {
    const value = JSON.parse(raw);
    const payload = value.payload ?? value.item;
    if (value.type !== "event_msg") return null;
    if (payload?.type === "task_started") {
      return { idle: false, activeTurnId: payload.turn_id ?? "unknown", lastLifecycle: payload.type };
    }
    if (["task_complete", "turn_aborted"].includes(payload?.type)) {
      return { idle: true, activeTurnId: null, lastLifecycle: payload.type };
    }
  } catch {}
  return null;
}

function readLifecycleSummary(filePath, size) {
  const fd = fs.openSync(filePath, "r");
  try {
    const firstLength = Math.min(size, SCAN_CHUNK_BYTES);
    const first = Buffer.allocUnsafe(firstLength);
    fs.readSync(fd, first, 0, firstLength, 0);
    let meta = parseSessionMeta(first.toString("utf8"));
    if (!meta.threadId && firstLength < size && !first.includes(10)) {
      // A large first record must report the same history as the open editor.
      try {
        const payload = readHeader(filePath);
        meta = { ...historyMetadata(payload), cwd: payload?.cwd ?? null };
      } catch { /* Keep malformed files available for inspection. */ }
    }

    let position = size;
    let leadingFragment = "";
    while (position > 0) {
      const start = Math.max(0, position - SCAN_CHUNK_BYTES);
      const length = position - start;
      const chunk = Buffer.allocUnsafe(length);
      fs.readSync(fd, chunk, 0, length, start);
      const lines = `${chunk.toString("utf8")}${leadingFragment}`.split(/\r?\n/);
      // Lifecycle records are short. Cap the cross-chunk fragment so a single
      // multi-megabyte tool/image JSON line cannot cause quadratic copying.
      leadingFragment = start > 0 ? (lines.shift() ?? "").slice(0, LIFECYCLE_LINE_OVERLAP) : "";
      for (let index = lines.length - 1; index >= 0; index -= 1) {
        const status = lifecycleFromLine(lines[index]);
        if (status) return { ...meta, status };
      }
      position = start;
    }
    return { ...meta, status: { idle: true, activeTurnId: null, lastLifecycle: null } };
  } finally {
    fs.closeSync(fd);
  }
}

function scanLifecycle(filePath, stat) {
  const cached = fileCache.get(filePath);
  if (cached && cached.size === stat.size && cached.mtimeMs === stat.mtimeMs) return cached;
  const summary = readLifecycleSummary(filePath, stat.size);
  const result = { size: stat.size, mtimeMs: stat.mtimeMs, ...summary };
  fileCache.set(filePath, result);
  return result;
}

function walkJsonl(root, output, maxFiles) {
  if (!fs.existsSync(root) || output.length >= maxFiles) return;
  const stack = [root];
  while (stack.length && output.length < maxFiles) {
    const dir = stack.pop();
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) stack.push(full);
      else if (entry.isFile() && entry.name.endsWith(".jsonl")) output.push(full);
    }
  }
}

// A revert can create several files with the same conversation ID. Hide older
// segments only when one discovered file agrees with Codex on both path and ID.
function currentSegments(rollouts, byPath) {
  const current = new Map();
  for (const item of rollouts) {
    const id = item.threadId;
    if (!id || byPath.get(pathKey(item.path))?.id !== id) continue;
    current.set(id, current.has(id) ? null : item);
  }
  for (const item of current.values()) {
    if (item) item.isCurrentSegment = true;
  }
  return rollouts.filter(item => !current.get(item.threadId) || item.isCurrentSegment);
}

export function discoverRollouts({ root = path.join(codexHome(), "sessions"), limit = 200 } = {}) {
  const files = [];
  const metadata = threadMetadata();
  let history;
  walkJsonl(path.resolve(root), files, Math.max(limit * 4, limit));
  const rollouts = files.map((filePath) => {
    try {
      const stat = fs.statSync(filePath);
      const scan = scanLifecycle(filePath, stat);
      if (scan.historyMode === "paginated") history ??= indexHistory({ cached: true });
      const dbRow = metadata.byPath.get(pathKey(filePath)) ?? metadata.byId.get(scan.threadId);
      const edge = metadata.parentByChild.get(scan.threadId);
      const parentThreadId = edge?.parentThreadId ?? sourceParent(dbRow);
      const isSubagent = Boolean(parentThreadId || dbRow?.agent_nickname || dbRow?.agent_path);
      return {
        path: filePath,
        name: path.basename(filePath),
        mtimeMs: stat.mtimeMs,
        size: stat.size,
        threadId: scan.threadId ?? null,
        isFork: scan.isFork,
        inheritsHistory: scan.inheritsHistory,
        sharedRange: sharedRange(scan, history, filePath),
        cwd: scan.cwd ?? null,
        title: dbRow?.name?.trim() || (isSubagent ? childDisplayTitle(dbRow) : cleanTitle(dbRow?.title) || cleanTitle(dbRow?.first_user_message) || "Untitled thread"),
        parentThreadId: parentThreadId ?? null,
        isSubagent,
        agentNickname: dbRow?.agent_nickname ?? null,
        agentPath: dbRow?.agent_path ?? null,
        threadSource: dbRow?.thread_source ?? null,
        edgeStatus: edge?.edgeStatus ?? null,
        status: scan.status,
      };
    } catch (error) {
      return { path: filePath, name: path.basename(filePath), error: error.message, mtimeMs: 0, size: 0 };
    }
  });
  return currentSegments(rollouts, metadata.byPath)
    .sort((a, b) => b.mtimeMs - a.mtimeMs)
    .slice(0, limit);
}
