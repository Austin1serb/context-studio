import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { codexHome } from "./discovery.mjs";

function blocked(message) {
  return Object.assign(new Error(message), { code: "SHARED_HISTORY" });
}

// Only inspect the first record. A child can be compressed or archived even
// when the local session being edited is neither.
function readHeader(file) {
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
      return (record.payload ?? record.item)?.history_base;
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

export function checkSharedHistory(current, replacement) {
  const { historyMode, historyBase, threadId } = current.document.meta;
  if (historyMode !== "paginated" || current.buffer.equals(replacement)) return;
  const start = historyBase?.end_ordinal_exclusive ?? 0;
  let cutoff = start;
  let bytes = 0;
  try {
    for (const dir of ["sessions", "archived_sessions"]) {
      for (const file of sessions(path.join(codexHome(), dir))) {
        const base = readHeader(file);
        if (!base || base.thread_id !== threadId) continue;
        if (!Number.isSafeInteger(base.end_ordinal_exclusive) || base.end_ordinal_exclusive < 0 ||
            !Number.isSafeInteger(base.end_byte_offset) || base.end_byte_offset < 0) {
          throw blocked("A dependent thread has an invalid history boundary.");
        }
        // The same thread can continue in a new segment. An earlier segment's
        // byte offset does not apply to this file.
        if (base.end_ordinal_exclusive <= start) continue;
        cutoff = Math.max(cutoff, base.end_ordinal_exclusive);
        bytes = Math.max(bytes, base.end_byte_offset);
      }
    }
  } catch (error) {
    if (error.code === "SHARED_HISTORY") throw error;
    throw blocked("Could not check all local session headers for shared history. No changes were written.");
  }
  if (cutoff === start) return;

  // Guard both the referenced byte range and the complete referenced records.
  let cursor = 0;
  let ordinal = start;
  while (ordinal < cutoff && cursor < current.buffer.length) {
    const lf = current.buffer.indexOf(10, cursor);
    const end = lf < 0 ? current.buffer.length : lf + 1;
    const line = current.buffer.subarray(cursor, end);
    if (line.some((byte) => ![9, 10, 13, 32].includes(byte))) ordinal++;
    cursor = end;
  }
  const boundary = Math.max(cursor, bytes);
  if (ordinal !== cutoff || boundary > current.buffer.length ||
      !current.buffer.subarray(0, boundary).equals(replacement.subarray(0, boundary))) {
    throw blocked("Another thread uses this part of the conversation. Only changes after the shared history can be saved.");
  }
}
