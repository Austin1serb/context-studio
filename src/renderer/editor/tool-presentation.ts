import {
  AcronymJs,
  FileText,
  FolderOpen,
  Globe,
  Image,
  ImageGeneration,
  MagnifyingGlass,
  PencilEdit,
  TerminalWindow,
  Users,
  WindowGlobe,
} from "@nebutra/icons";
import type { Entry } from "../../shared/studio";

const activities = new Map([
  ["read", { label: "Read file", Icon: FileText }],
  ["list_files", { label: "List files", Icon: FolderOpen }],
  ["search", { label: "Search files", Icon: MagnifyingGlass }],
  ["edit", { label: "Edit file", Icon: PencilEdit }],
  ["web_search", { label: "Web search", Icon: Globe }],
  ["open_page", { label: "Open webpage", Icon: WindowGlobe }],
  ["find_in_page", { label: "Find in page", Icon: MagnifyingGlass }],
  ["view_image", { label: "View image", Icon: Image }],
  ["generate_image", { label: "Generate image", Icon: ImageGeneration }],
  ["command", { label: "Run command", Icon: TerminalWindow }],
  ["subagent", { label: "Subagent", Icon: Users }],
]);

export function toolPresentation(entry: Pick<Entry, "kind" | "toolActivity" | "toolName">) {
  if (entry.kind !== "tool-output" && entry.kind !== "tool-activity") return;
  return (
    (entry.toolActivity && activities.get(entry.toolActivity)) || {
      label: entry.toolName || "Tool output",
      Icon: entry.toolName === "js" ? AcronymJs : TerminalWindow,
    }
  );
}
