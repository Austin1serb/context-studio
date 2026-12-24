import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { codexHome } from "./home.mjs";

export function historyMetadata(payload) {
  const threadId = payload?.id ?? payload?.session_id ?? null;
  const historyBase = payload?.history_base ?? null;
  return {
    threadId, historyBase,
    historyMode: payload?.history_mode ?? "legacy",
    isFork: Boolean(payload?.forked_from_id),
    inheritsHistory: Boolean(historyBase?.thread_id && historyBase.thread_id !== threadId),
  };
}

function blocked(message) {
  return Object.assign(new Error(message), { code: "SHARED_HISTORY" });
}

// Only inspect the first record. A child can be compressed or archived even
// when the local session being edited is neither.
export function readHeader(file) {
  const compressed = file.endsWith(".zst");
  const fd = fs.openSync(file, "r");
  try {
    const size = fs.fstatSync(fd).size;
    if (size === 0) return null;
    for (let limit = 65536; limit <= 8 * 1024 * 1024; limit *= 2) {
      const bytes = Buffer.alloc(Math.min(limit, size));
      const count = fs.readSync(fd, bytes, 0, bytes.length, 0);
      const input = bytes.subarray(0, count);
      if (compressed && !zlib.zstdDecompressSync) {
        throw blocked("Checking compressed dependencies requires Node.js 22.15 or newer.");
      }
      const data = compressed ? zlib.zstdDecompressSync(input, {
        finishFlush: zlib.constants.ZSTD_e_continue, maxOutputLength: 64 * 1024 * 1024,
      }) : input;
      const end = data.indexOf(10);
      if (end === -1 && count < size) continue;
      const record = JSON.parse(data.toString("utf8", 0, end < 0 ? data.length : end));
      if (record.type !== "session_meta") break;
      return record.payload ?? record.item;
    }
    throw blocked("Cannot verify a dependent session header. No changes were written.");
  } finally {
    fs.closeSync(fd);
  }
}

function* sessions(root) {
  if (!fs.existsSync(root)) return;
  for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
    const file = path.join(root, entry.name);
    if (entry.isDirectory()) yield* sessions(file);
    else if (entry.isFile() && /\.jsonl(?:\.zst)?$/.test(entry.name)) yield file;
  }
}

// The sidebar polls frequently. Cache only dependency metadata for display.
// Save and restore always read every header again.
let headers = new Map();
export function indexHistory({ cached = false } = {}) {
  const next = new Map();
  const dependents = new Map();
  try {
    for (const dir of ["sessions", "archived_sessions"]) {
      for (const file of sessions(path.join(codexHome(), dir))) {
        let base;
        if (cached) {
          const { size, ctimeMs } = fs.statSync(file);
          const prev = headers.get(file);
          base = prev && prev.size === size && prev.ctimeMs === ctimeMs ? prev.base : readHeader(file)?.history_base;
          next.set(file, { size, ctimeMs, base });
        } else {
          base = readHeader(file)?.history_base;
        }
        if (!base) continue;
        if (!dependents.has(base.thread_id)) dependents.set(base.thread_id, []);
        dependents.get(base.thread_id).push(base);
      }
    }
    if (cached) headers = next;
    return { dependents };
  } catch (error) {
    return { error: error.code === "SHARED_HISTORY" ? error.message : "Could not check all local session headers for shared history." };
  }
}

// Revert keeps the conversation ID but creates a new physical rollout.
// history_base.thread_id refers to that rollout, identified by the suffix.
export function rolloutId(filePath, threadId) {
  const name = path.basename(filePath ?? "");
  const suffix = /_([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.jsonl(?:\.zst)?$/i.exec(name);
  if (!suffix || !name.startsWith("rollout-") || !name.slice(0, suffix.index).endsWith(`-${threadId}`)) return threadId;
  return suffix[1].toLowerCase();
}

export function sharedRange({ historyMode, threadId, historyBase }, index, filePath) {
  if (historyMode !== "paginated") return null;
  if (index.error) return { error: index.error };
  const start = historyBase?.end_ordinal_exclusive ?? 0;
  let cutoff = start;
  let bytes = 0;
  for (const base of index.dependents.get(rolloutId(filePath, threadId)) ?? []) {
    if (!Number.isSafeInteger(base.end_ordinal_exclusive) || base.end_ordinal_exclusive < 0 ||
        !Number.isSafeInteger(base.end_byte_offset) || base.end_byte_offset < 0) {
      return { error: "A dependent thread has an invalid history boundary." };
    }
    // Byte offsets in earlier segments of the same thread don't apply here.
    if (base.end_ordinal_exclusive <= start) continue;
    cutoff = Math.max(cutoff, base.end_ordinal_exclusive);
    bytes = Math.max(bytes, base.end_byte_offset);
  }
  return cutoff === start ? null : { start, cutoff, bytes };
}

export function protectedPrefix(buffer, { start, cutoff, bytes }) {
  // Guard both the referenced byte range and the complete referenced records.
  let cursor = 0;
  let ordinal = start;
  let lines = 0;
  let boundary = bytes;
  while ((ordinal < cutoff || cursor < bytes) && cursor < buffer.length) {
    const lf = buffer.indexOf(10, cursor);
    const end = lf < 0 ? buffer.length : lf + 1;
    const line = buffer.subarray(cursor, end);
    if (ordinal < cutoff && line.some((byte) => ![9, 10, 13, 32].includes(byte))) {
      ordinal++;
      boundary = Math.max(boundary, end);
    }
    cursor = end;
    lines++;
  }
  return { lines, boundary, valid: ordinal === cutoff && bytes <= buffer.length };
}

export function checkSharedHistory(current, replacement) {
  const meta = current.document.meta;
  if (meta.historyMode !== "paginated" || current.buffer.equals(replacement)) return;
  const range = sharedRange(meta, indexHistory(), current.resolved);
  if (!range) return;
  if (range.error) throw blocked(range.error);
  const { boundary, valid } = protectedPrefix(current.buffer, range);
  if (!valid ||
      !current.buffer.subarray(0, boundary).equals(replacement.subarray(0, boundary))) {
    throw blocked("Another thread uses this part of the conversation. Only changes after the shared history can be saved.");
  }
}
