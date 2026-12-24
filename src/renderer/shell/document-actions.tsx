import { FloppyDisk, RefreshClockwise } from "@nebutra/icons";
import { Button, IconButton, Spinner } from "../ui/controls";

interface DocumentActionsProps {
  running: boolean;
  dirty: boolean;
  busy: boolean;
  canSave: boolean;
  issue: string | null;
  reload: () => void;
  save: () => void;
}

export function DocumentActions({
  running,
  dirty,
  busy,
  canSave,
  issue,
  reload,
  save,
}: DocumentActionsProps) {
  return (
    <div className="document-actions ml-auto flex items-center">
      {running && <Spinner label="Running" />}
      {dirty && (
        <span
          id="dirtyBadge"
          className="flex items-center whitespace-nowrap text-muted"
          title="Unsaved changes"
        >
          Unsaved changes
        </span>
      )}
      <IconButton
        id="reloadButton"
        className="data-[issue=true]:text-accent"
        label="Reload conversation"
        title={issue ?? "Reload conversation"}
        aria-description={issue ?? undefined}
        data-issue={Boolean(issue)}
        disabled={busy}
        onClick={reload}
      >
        <RefreshClockwise />
      </IconButton>
      <Button
        id="saveButton"
        aria-label="Save"
        variant="primary"
        size="small"
        disabled={!canSave}
        onClick={save}
        title={issue ?? "Save changes (⌘S)"}
      >
        <FloppyDisk />
        <span>Save</span>
      </Button>
    </div>
  );
}
