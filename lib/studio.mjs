import { execFileSync } from "node:child_process";
import { realpathSync, statSync } from "node:fs";
import { userInfo } from "node:os";
import { join, resolve, sep } from "node:path";
import { codexHome } from "./home.mjs";
import { compactUiSummary } from "./ui-summary.mjs";

export function sessionFile(path) {
  const root = realpathSync(join(codexHome(), "sessions"));
  const file = realpathSync(path);
  if (!file.startsWith(root + sep) || !file.endsWith(".jsonl") || !statSync(file).isFile()) {
    throw new Error("Invalid session path");
  }
  return file;
}

// An idle turn can still be held in a client's memory. Isolated test homes
// do not share the macOS account's default Codex store.
export function checkStudioWrite() {
  if (process.platform !== "darwin") return;
  const { homedir, uid } = userInfo();
  const live = join(homedir, ".codex");
  if (resolve(codexHome()) !== live && realpathSync(codexHome()) !== realpathSync(live)) return;
  let processes;
  try {
    processes = execFileSync("/bin/ps", ["-U", String(uid), "-o", "comm="], { encoding: "utf8" });
  } catch {
    throw new Error("Could not check for running Codex clients. Try again before saving.");
  }
  if (/(?:^|\/)(?:ChatGPT|Codex|codex-cli)\s*$/im.test(processes)) {
    throw new Error("Quit ChatGPT and Codex before saving or restoring. Your draft is still here.");
  }
}

// Keep aggregate history totals, but send only active entries to the new renderer.
export function studioSummary(summary) {
  const { contextStats, usage } = summary;
  return compactUiSummary({
    ...summary,
    contextStats: { activeVisibleTokens: contextStats.activeVisibleTokens },
    usage: {
      input: (usage?.reference_input_usage ?? usage?.last_token_usage)?.input_tokens,
      model_context_window: usage?.model_context_window,
    },
    entries: summary.entries.filter(entry => entry.inActiveContext),
  });
}
