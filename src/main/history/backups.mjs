import fs from "node:fs";
import path from "node:path";
import { isDeepStrictEqual } from "node:util";
import { codexHome } from "./discovery.mjs";
import { parseJsonl, readRollout, sha256 } from "./rollout.mjs";
import { checkSharedHistory } from "./shared-history.mjs";
import { replaceWithTranscript, snapshotTranscript } from "./transcript.mjs";

function backupRoot() {
  return process.env.CONTEXT_STUDIO_BACKUP_DIR
    ? path.resolve(process.env.CONTEXT_STUDIO_BACKUP_DIR)
    : path.join(codexHome(), "context-studio", "backups");
}

function safeThreadId(threadId) {
  return String(threadId || "unknown").replace(/[^a-zA-Z0-9_-]/g, "_");
}

function threadDir(threadId) {
  return path.join(backupRoot(), safeThreadId(threadId));
}

function readMetadata(metaPath) {
  try { return JSON.parse(fs.readFileSync(metaPath, "utf8")); }
  catch { return null; }
}

export function listBackups(threadId) {
  const dir = threadDir(threadId);
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".meta.json"))
    .map((entry) => readMetadata(path.join(dir, entry.name)))
    .filter(Boolean)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

function writeBackup({ sourcePath, buffer, reason, sourceHash, threadId, label = null, kind = "manual" }) {
  const dir = threadDir(threadId);
  fs.mkdirSync(dir, { recursive: true });
  const createdAt = new Date().toISOString();
  const id = `${createdAt.replace(/[:.]/g, "-")}-${kind}`;
  const dataPath = path.join(dir, `${id}.jsonl`);
  const metaPath = path.join(dir, `${id}.meta.json`);
  const metadata = {
    id, kind, label, reason, createdAt, threadId, sourcePath,
    sourceHash: sourceHash || sha256(buffer), size: buffer.length,
    dataPath,
  };
  const rows = snapshotTranscript(parseJsonl(buffer, sourcePath), sourcePath, buffer);
  if (rows) {
    const snapshot = Buffer.from(JSON.stringify(rows));
    metadata.transcriptHash = sha256(snapshot);
    fs.writeFileSync(`${dataPath}.index.json`, snapshot, { flag: "wx", mode: 0o600 });
  }
  fs.writeFileSync(dataPath, buffer, { flag: "wx" });
  fs.writeFileSync(metaPath, `${JSON.stringify(metadata, null, 2)}\n`, { flag: "wx" });
  return metadata;
}

export function ensureOriginalBackup(args) {
  const indexed = args.historyMode === "paginated" && fs.existsSync(path.join(codexHome(), "thread_history_1.sqlite"));
  const existing = listBackups(args.threadId).find((backup) => backup.kind === "original" &&
    backup.sourcePath === args.sourcePath && (!indexed || backup.transcriptHash));
  if (existing) return { ...existing, created: false };
  return { ...writeBackup({ ...args, kind: "original", reason: "original-before-first-edit", label: "Original" }), created: true };
}

export function createManualBackup(args) {
  return writeBackup({ ...args, kind: "manual", reason: "manual", label: args.label || "Manual backup" });
}

export function createVersion(args) {
  const original = ensureOriginalBackup(args);
  if (original.created) return original.dataPath;
  return writeBackup({ ...args, kind: "automatic", label: "Automatic" }).dataPath;
}

export function readBackup(threadId, backupId) {
  const backup = listBackups(threadId).find((item) => item.id === backupId);
  if (!backup) throw Object.assign(new Error("Backup version not found"), { code: "BACKUP_NOT_FOUND" });
  const resolved = path.resolve(backup.dataPath);
  const allowedDir = path.resolve(threadDir(threadId)) + path.sep;
  if (!resolved.startsWith(allowedDir)) throw Object.assign(new Error("Backup path escaped its thread directory"), { code: "INVALID_BACKUP" });
  const buffer = fs.readFileSync(resolved);
  if (backup.size !== buffer.length || backup.sourceHash !== sha256(buffer)) {
    throw Object.assign(new Error("Backup content does not match its recorded size or hash"), { code: "INVALID_BACKUP" });
  }
  const document = parseJsonl(buffer, resolved);
  if (!document.validation.ok || document.meta.threadId !== threadId) {
    throw Object.assign(new Error("Backup failed structural or thread identity validation"), { code: "INVALID_BACKUP", details: document.validation.issues });
  }
  let rows = null;
  if (backup.transcriptHash) {
    const snapshot = fs.readFileSync(`${resolved}.index.json`);
    if (sha256(snapshot) !== backup.transcriptHash) throw new Error("Backup transcript checksum mismatch.");
    rows = JSON.parse(snapshot);
  }
  return { backup, buffer, document, rows };
}

export function removeBackupFiles({ threadId, id }) {
  // Derive every target here. No path supplied by the renderer or the metadata
  // is ever passed to unlink.
  if (!threadId || typeof id !== "string" || !/^[a-zA-Z0-9_-]+$/.test(id)) {
    throw new Error("Invalid backup identifier.");
  }
  const dir = threadDir(threadId);
  const dataPath = path.join(dir, `${id}.jsonl`);
  const metaPath = path.join(dir, `${id}.meta.json`);
  if (!fs.lstatSync(dir, { throwIfNoEntry: false })?.isDirectory() ||
      !fs.lstatSync(metaPath, { throwIfNoEntry: false })?.isFile()) {
    throw new Error("Backup unavailable. Reload the conversation to refresh the list.");
  }
  const backup = readMetadata(metaPath);
  if (backup?.id !== id || backup.threadId !== threadId || backup.dataPath !== dataPath) {
    throw new Error("Backup details do not match this version. Check the backup folder.");
  }
  const files = [dataPath];
  if (backup.transcriptHash) files.push(`${dataPath}.index.json`);
  for (const file of files) {
    const stat = fs.lstatSync(file, { throwIfNoEntry: false });
    if (stat && !stat.isFile()) throw new Error("Invalid backup file. Check the backup folder.");
  }
  // Remove the listing last so interrupted deletions can be retried.
  for (const file of files) fs.rmSync(file, { force: true });
  fs.unlinkSync(metaPath);
}

export function restoreBackup({ filePath, expectedHash, threadId, backupId }) {
  const current = readRollout(filePath);
  if (current.document.meta.threadId !== threadId) {
    throw Object.assign(new Error("The selected rollout does not belong to the requested thread"), { code: "THREAD_ID_MISMATCH" });
  }
  if (current.hash !== expectedHash) throw Object.assign(new Error("The rollout changed after it was opened. Reload before restoring."), { code: "RACE_DETECTED" });
  if (!current.document.status.idle) throw Object.assign(new Error(`Turn ${current.document.status.activeTurnId} is active.`), { code: "THREAD_ACTIVE" });
  const selected = readBackup(threadId, backupId);
  if (current.document.meta.historyMode !== selected.document.meta.historyMode ||
      !isDeepStrictEqual(current.document.meta.historyBase, selected.document.meta.historyBase)) {
    throw Object.assign(new Error("The backup references a different history segment."), { code: "HISTORY_BASE_MISMATCH" });
  }
  checkSharedHistory(current, selected.buffer);
  createVersion({ sourcePath: current.resolved, buffer: current.buffer, sourceHash: current.hash,
    reason: "auto-before-restore", threadId, historyMode: current.document.meta.historyMode });
  const tempPath = `${current.resolved}.context-studio.restore.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tempPath, selected.buffer, { flag: "wx" });
  try {
    const finalSnapshot = readRollout(current.resolved);
    if (!finalSnapshot.document.status.idle) throw Object.assign(new Error(`Turn ${finalSnapshot.document.status.activeTurnId} became active during restore.`), { code: "THREAD_BECAME_ACTIVE" });
    if (finalSnapshot.hash !== expectedHash) throw Object.assign(new Error("The rollout changed during restore."), { code: "RACE_DURING_SAVE" });
    replaceWithTranscript(finalSnapshot, selected.document, selected.buffer, tempPath, selected.rows);
  } catch (error) {
    if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath);
    throw error;
  }
  return { restored: selected.backup, summary: readRollout(current.resolved).summary };
}
