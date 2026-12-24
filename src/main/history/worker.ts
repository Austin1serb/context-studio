import { parentPort } from "node:worker_threads";
import type { Job, Reply, Request, Save, Snapshot } from "../../shared/studio";
import {
  createManualBackup,
  createVersion,
  listBackups,
  removeBackupFiles,
  restoreBackup,
} from "./backups.mjs";
import { discoverRollouts } from "./discovery.mjs";
import { readRollout, safeSave } from "./rollout.mjs";
import { checkStudioWrite, sessionFile, studioSummary } from "./studio.mjs";
import { findUiEntry } from "./ui-summary.mjs";

// JS defaults of [] and null otherwise infer never[] and null for these options.
type SaveOptions = Omit<Save, "path"> & {
  filePath: string;
  backupWriter?: (args: Parameters<typeof createVersion>[0]) => string;
};
const save = safeSave as (options: SaveOptions) => ReturnType<typeof safeSave>;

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
  if (method === "rollouts") return { rollouts: discoverRollouts({ limit: 250 }) };
  const filePath = sessionFile(data.path);
  switch (method) {
    case "open":
      return studioSummary(readRollout(filePath).summary);
    case "entry": {
      const { summary, document } = readRollout(filePath);
      if (data.expectedHash && summary.hash !== data.expectedHash)
        throw new Error("History changed. Reload to see the current entry.");
      return findUiEntry(summary, data.entryId, document);
    }
    case "backups":
      return { backups: listBackups(readRollout(filePath).summary.meta.threadId) };
    case "createBackup":
      return manualBackup(filePath, data);
    case "deleteBackup": {
      // This only affects stored versions. Live history and drafts can keep changing.
      const threadId = readRollout(filePath).summary.meta.threadId;
      if (!threadId || threadId !== data.threadId)
        throw new Error("The selected conversation changed. Reload before deleting a backup.");
      removeBackupFiles({ threadId, id: data.backupId });
      return { backups: listBackups(threadId) };
    }
    case "save": {
      checkStudioWrite();
      const result = save({
        filePath,
        expectedHash: data.expectedHash,
        patches: data.patches,
        deletions: data.deletions,
        backupWriter: createVersion,
      });
      return { ...result, summary: studioSummary(result.summary) };
    }
    case "restore": {
      checkStudioWrite();
      const result = restoreBackup({
        filePath,
        expectedHash: data.expectedHash,
        threadId: data.threadId,
        backupId: data.backupId,
      });
      return { ...result, summary: studioSummary(result.summary) };
    }
  }
}

const port = parentPort;
if (!port) throw new Error("History must run in a worker.");
port.on("message", async ({ id, request }: Job) => {
  try {
    port.postMessage({ id, value: await run(request) } satisfies Reply);
  } catch (error) {
    const code = error instanceof Error && "code" in error ? `${String(error.code)}: ` : "";
    port.postMessage({
      id,
      error: code + (error instanceof Error ? error.message : String(error)),
    } satisfies Reply);
  }
});
