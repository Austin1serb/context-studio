import { useEffect, useLayoutEffect, useRef } from "react";
import type { Summary } from "../../shared/studio";
import { useToast } from "../ui/Toast";

const messages: Record<string, string> = {
  "invalid-json": "Unreadable JSON",
  "missing-session-meta": "Missing session header",
  "invalid-history-base": "Invalid inherited history",
  "invalid-ordinal": "Unexpected record number",
  "orphan-tool-output": "Missing tool call",
  "duplicate-tool-pair": "Duplicate tool call or result",
  "orphan-compacted-tool-output": "Missing compacted tool call",
  "duplicate-compacted-tool-pair": "Duplicate compacted tool call or result",
};
function validationLabel(doc: Summary) {
  if (doc.stale) return "History changed. Reload to continue.";
  if (doc.historyError) return "Read-only. " + doc.historyError;
  if (doc.validation.ok) return null;
  const issues = doc.validation.issues.filter((issue) => issue.severity === "error");
  return (
    [
      ...new Set(
        issues.map(
          ({ code, line }) =>
            (messages[code] || "Invalid structure") + (line ? ` (line ${line})` : ""),
        ),
      ),
    ]
      .slice(0, 2)
      .join(" · ") || "Invalid structure"
  );
}

export function useHistoryNotice(doc: Summary | null, reload: () => void) {
  const notify = useToast();
  const path = doc?.path;
  const issue = doc && validationLabel(doc);
  const inherited = doc?.meta.inheritsHistory && !doc.meta.isFork;
  // A draft may start after the toast appeared. Always use the current discard guard.
  const latestReload = useRef(reload);
  const lastHint = useRef<string | null>(null);
  useLayoutEffect(() => {
    latestReload.current = reload;
  }, [reload]);

  useEffect(() => {
    if (!path) return;
    if (!issue) {
      if (!inherited) lastHint.current = null;
      if (inherited && lastHint.current !== path) {
        lastHint.current = path;
        return notify("Only entries from this part of the conversation are shown", {
          workspaceOnly: true,
          variant: "warning",
        });
      }
      return;
    }
    // A clean document usually refreshes automatically within the same poll.
    let dismiss: (() => void) | undefined;
    const delay = setTimeout(() => {
      dismiss = notify(issue, {
        workspaceOnly: true,
        blocking: true,
        preserve: true,
        action: { label: "Reload", onClick: () => latestReload.current() },
      });
    }, 300);
    return () => {
      clearTimeout(delay);
      dismiss?.();
    };
  }, [path, issue, inherited, notify]);

  return issue;
}
