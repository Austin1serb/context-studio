import { ClockRewind, LockClosed } from "@nebutra/icons";
import { type ReactNode, useState } from "react";
import type { Entry } from "../../shared/studio";
import { Button } from "../ui/controls";
import { fmtNumber } from "./budget";
import type { EntryActions } from "./entry-card";
import { EntryImages } from "./entry-images";
import { entrySymbol } from "./entry-presentation";

function LockNote({ children }: { children: ReactNode }) {
  return (
    <div className="text-label-12 flex items-center gap-1.5 border-t border-divider px-3 py-2.5 text-muted/80">
      {children}
    </div>
  );
}

export function EntryBody({
  entry,
  edited,
  deleted,
  actions,
  expanded,
  expand,
}: {
  entry: Entry;
  edited?: string;
  deleted: boolean;
  actions: EntryActions;
  expanded: boolean;
  expand: (fullText?: string) => void;
}) {
  const [loading, setLoading] = useState("Load full text");
  const { busy, edit, loadEntry, fail } = actions;
  const text = edited ?? entry.text;
  const collapsed =
    entry.editable && !deleted && edited === undefined && text.length > 20000 && !expanded;

  async function load() {
    setLoading("Loading…");
    try {
      expand((await loadEntry(entry.id)).text);
      setLoading("Load full text");
    } catch (error) {
      fail(error);
      setLoading("Try again");
    }
  }

  const textButton = (entry.textLength !== undefined || collapsed) && (
    <Button
      size="small"
      className="ml-auto flex-none"
      aria-expanded={expanded}
      disabled={entry.textOmitted && (busy || loading === "Loading…")}
      onClick={() => (entry.textOmitted ? void load() : expand())}
    >
      {expanded ? "Hide full text" : collapsed ? "Load and edit" : loading}
    </Button>
  );

  if (entry.textOmitted || collapsed) {
    const preview = entry.textOmitted ? entry.text : text.slice(0, 4000);
    const length = entry.textOmitted ? (entry.textLength ?? 0) : text.length;
    return (
      <>
        {entry.imageCount && <EntryImages entry={entry} loadEntry={loadEntry} />}
        <div className="locked-text">
          {preview}
          {entry.textOmitted ? "\n\n… Omitted " : "\n\n… Collapsed "}
          {fmtNumber(Math.max(0, length - preview.length))} characters …
        </div>
        <LockNote>
          {entry.textOmitted ? "Large entry" : "Large output"}
          {textButton}
        </LockNote>
      </>
    );
  }

  if (entry.editable && !deleted) {
    return (
      <>
        <textarea
          className="ui-field"
          spellCheck={false}
          aria-label={`Edit ${entrySymbol(entry).label}`}
          value={text}
          disabled={busy}
          onChange={(event) => edit(entry, event.currentTarget.value)}
        />
        {textButton && <LockNote>Large entry{textButton}</LockNote>}
      </>
    );
  }

  return (
    <>
      {entry.imageCount && <EntryImages entry={entry} loadEntry={loadEntry} />}
      {text && <div className="locked-text">{text}</div>}
      <LockNote>
        {deleted ? <ClockRewind size={12} /> : <LockClosed size={12} />}
        {deleted
          ? "Undo deletion to keep this entry."
          : entry.lockedReason || "This record is read-only."}
        {textButton}
      </LockNote>
    </>
  );
}
