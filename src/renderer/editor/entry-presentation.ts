import { Brain, Code, Image, Layers, Message, User } from "@nebutra/icons";
import type { Entry } from "../../shared/studio";
import type { Tone } from "../ui/controls";
import { toolPresentation } from "./tool-presentation";

export type EntryLabel = Pick<
  Entry,
  | "role"
  | "kind"
  | "toolActivity"
  | "toolName"
  | "lockedReason"
  | "imageCount"
  | "hasEncryptedContent"
  | "editable"
>;

export function entrySymbol(entry: EntryLabel): { Icon: typeof Code; label: string; tone?: Tone } {
  const tool = toolPresentation(entry);
  if (tool) return { ...tool, tone: "teal" };
  if (entry.role === "image") return { Icon: Image, label: "Image" };
  if (entry.kind === "reasoning") return { Icon: Brain, label: "Reasoning", tone: "purple" };
  if (entry.kind === "compaction-summary")
    return { Icon: Layers, label: "Compaction summary", tone: "pink" };
  if (entry.role === "user") return { Icon: User, label: "User", tone: "blue" };
  return {
    Icon: entry.role === "assistant" ? Message : Code,
    label: entry.role.charAt(0).toUpperCase() + entry.role.slice(1),
  };
}

export function entryLock(entry: Entry, inSharedGroup: boolean, historyError: boolean) {
  if (entry.sharedLocked && !inSharedGroup) return historyError ? "Read-only" : "Shared · Locked";
  return entry.sharedDeleteLocked ? "Shared link · Cannot delete" : "";
}
