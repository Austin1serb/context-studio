import type { Request } from "../shared/studio";

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function nonEmpty(value: unknown): value is string {
  return typeof value === "string" && value.length > 0;
}

export function validRequest(input: unknown): input is Request {
  if (!record(input)) return false;
  const { method, data } = input;
  if (method === "rollouts") return data === undefined;
  if (!record(data) || !nonEmpty(data.path) || !data.path.endsWith(".jsonl")) return false;
  if (method === "open" || method === "backups") return true;
  if (method === "entry")
    return (
      nonEmpty(data.entryId) && (data.expectedHash === undefined || nonEmpty(data.expectedHash))
    );
  if (method === "deleteBackup")
    return (
      nonEmpty(data.threadId) && nonEmpty(data.backupId) && /^[a-zA-Z0-9_-]+$/.test(data.backupId)
    );
  if (!nonEmpty(data.expectedHash)) return false;
  switch (method) {
    case "createBackup":
      return data.label === undefined || typeof data.label === "string";
    case "restore":
      return nonEmpty(data.threadId) && nonEmpty(data.backupId);
    case "save":
      return (
        Array.isArray(data.patches) &&
        Array.isArray(data.deletions) &&
        data.patches.every(
          (patch: unknown) => record(patch) && nonEmpty(patch.id) && typeof patch.text === "string",
        ) &&
        data.deletions.every(nonEmpty)
      );
    default:
      return false;
  }
}
