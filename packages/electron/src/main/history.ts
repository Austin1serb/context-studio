import { realpathSync, statSync } from "node:fs";
import { join, sep } from "node:path";
import { parentPort } from "node:worker_threads";
import {
  createManualBackup,
  ensureOriginalBackup,
  listBackups,
  removeBackupFiles,
  restoreBackup,
} from "../../../../lib/backups.mjs";
import { codexHome, discoverRollouts } from "../../../../lib/discovery.mjs";
import { readRollout, safeSave } from "../../../../lib/rollout.mjs";
import { compactUiSummary, findUiEntry } from "../../../../lib/ui-summary.mjs";
import type { Job, Reply, Request, Save, Snapshot } from "../shared/studio";

// JS defaults of [] and null otherwise infer never[] and null for these options.
type SaveOptions = Omit<Save, "path"> & {
  filePath: string;
  backupWriter?: (args: Parameters<typeof ensureOriginalBackup>[0]) => string;
};
const save = safeSave as (options: SaveOptions) => ReturnType<typeof safeSave>;

// The worker owns authorization and serializes writes with polling and reads.
let directWriteEnabled = false;

function sessionFile(path: string) {
  const root = realpathSync(join(codexHome(), "sessions"));
  const file = realpathSync(path);
  if (!file.startsWith(root + sep) || !file.endsWith(".jsonl") || !statSync(file).isFile()) {
    throw new Error("Invalid session path");
  }
  return file;
}

function manualBackup(filePath: string, { expectedHash, label }: Snapshot & { label?: string }) {
  const current = readRollout(filePath);
  if (current.hash !== expectedHash || !current.summary.status.idle)
    throw new Error("The thread is active or has changed. Reload before making a backup.");
  const threadId = current.summary.meta.threadId;
  const backup = createManualBackup({
    sourcePath: current.resolved,
    buffer: current.buffer,
    sourceHash: current.hash,
    threadId,
    label,
  });
  try {
    const finalSnapshot = readRollout(filePath);
    if (finalSnapshot.hash !== current.hash || !finalSnapshot.summary.status.idle)
      throw new Error("The thread became active or changed during backup.");
  } catch (error) {
    removeBackupFiles(backup);
    throw error;
  }
  return { backup, backups: listBackups(threadId) };
}

function run({ method, data }: Request) {
  if (method === "config") return { directWriteEnabled };
  if (method === "enableOffline") {
    if (data !== "EDIT") throw new Error("Type EDIT to enable offline editing.");
    directWriteEnabled = true;
    return { directWriteEnabled };
  }
  if (method === "rollouts") return { rollouts: discoverRollouts({ limit: 250 }) };
  if ((method === "save" || method === "restore") && !directWriteEnabled)
    throw new Error("Preview only. Close Codex and enable offline editing to save or restore.");
  const filePath = sessionFile(data.path);
  switch (method) {
    case "open":
      return compactUiSummary(readRollout(filePath).summary);
    case "entry":
      return findUiEntry(readRollout(filePath).summary, data.entryId);
    case "backups":
      return { backups: listBackups(readRollout(filePath).summary.meta.threadId) };
    case "createBackup":
      return manualBackup(filePath, data);
    case "save":
      return save({
        filePath,
        expectedHash: data.expectedHash,
        patches: data.patches,
        deletions: data.deletions,
        backupWriter: (args) => ensureOriginalBackup(args).dataPath,
      });
    case "restore":
      return restoreBackup({
        filePath,
        expectedHash: data.expectedHash,
        threadId: data.threadId,
        backupId: data.backupId,
      });
  }
}

const port = parentPort;
if (!port) throw new Error("History must run in a worker.");
port.on("message", ({ id, request }: Job) => {
  try {
    port.postMessage({ id, value: run(request) } satisfies Reply);
  } catch (error) {
    const code = error instanceof Error && "code" in error ? `${String(error.code)}: ` : "";
    port.postMessage({
      id,
      error: code + (error instanceof Error ? error.message : String(error)),
    } satisfies Reply);
  }
});
