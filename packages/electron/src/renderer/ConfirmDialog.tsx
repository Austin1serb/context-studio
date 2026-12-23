import { useState } from "react";
import type { Summary } from "../shared/studio";
import { analyzePrefixReuse, currentEntryTokens, fmtNumber } from "./budget";
import { Button, Checkbox, Input, Modal } from "./ui/controls";
import type { Draft } from "./useStudio";

function SaveSummary({ doc, draft, title }: { doc: Summary; draft: Draft; title: string }) {
  let before = 0;
  let after = 0;
  for (const entry of doc.entries) {
    before += entry.tokens;
    if (!draft.deletions.has(entry.id)) after += currentEntryTokens(entry, draft.edits);
  }
  const prefix = analyzePrefixReuse(doc, draft.edits, draft.deletions);
  return (
    <div id="saveSummary" className="save-summary">
      Text edits: <strong>{draft.edits.size}</strong>
      <br />
      Entries to delete: <strong>{draft.deletions.size}</strong>
      <br />
      Estimated history: <strong>{fmtNumber(before)}</strong> → <strong>{fmtNumber(after)}</strong>{" "}
      tokens
      <br />
      Prefix reuse: <strong>{prefix.badge}</strong>, retaining{" "}
      <strong>{prefix.ratio.toFixed(1)}%</strong> of the prefix
      <br />
      Thread: <strong>{title}</strong>
    </div>
  );
}

interface Props {
  mode: "offline" | "save";
  doc: Summary | null;
  draft: Draft;
  title: string;
  canSave: boolean;
  close: () => void;
  save: () => void;
  enable: (confirmation: string) => void;
}

export function ConfirmDialog({ mode, doc, draft, title, canSave, close, save, enable }: Props) {
  const [typed, setTyped] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const offline = mode === "offline";
  function accept() {
    close();
    if (offline) enable(typed);
    else save();
  }
  return (
    <Modal id="confirmModal" headingId="saveTitle" close={close}>
      <div className="modal-body">
        <h2 className="text-heading-20" id="saveTitle">
          {offline ? "Enable offline editing?" : "Update this thread?"}
        </h2>
        {offline ? (
          <>
            <p>
              Quit ChatGPT and all other Codex clients first. Keep them closed until you quit
              Context Studio. Saving or restoring while Codex is open can overwrite changes.
            </p>
            <label className="confirm-check" htmlFor="offlineInput">
              Type EDIT to enable saves and restores.
              <Input
                id="offlineInput"
                placeholder="EDIT"
                value={typed}
                onChange={(event) => setTyped(event.currentTarget.value)}
                spellCheck={false}
                autoComplete="off"
              />
            </label>
          </>
        ) : (
          doc && (
            <>
              <p>
                Save updates the session file and its local Codex transcript. The first save keeps a
                backup.
              </p>
              <SaveSummary doc={doc} draft={draft} title={title} />
              <Checkbox
                id="idleConfirm"
                checked={confirmed}
                onChange={(event) => setConfirmed(event.currentTarget.checked)}
              >
                I’ve closed ChatGPT and other Codex clients.
              </Checkbox>
            </>
          )
        )}
      </div>
      <div className="modal-actions">
        <Button type="button" id="cancelSave" variant="secondary" onClick={close}>
          Cancel
        </Button>
        <Button
          type="button"
          id={offline ? "confirmOffline" : "confirmSave"}
          variant="primary"
          disabled={offline ? typed !== "EDIT" : !confirmed || !canSave}
          onClick={accept}
        >
          {offline ? "Enable offline editing" : "Save changes"}
        </Button>
      </div>
    </Modal>
  );
}
