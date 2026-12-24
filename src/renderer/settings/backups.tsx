import { Archive } from "@nebutra/icons";
import { Button } from "../ui/controls";
import { SettingsRow } from "./settings-row";

export interface BackupsProps {
  title: string | null;
  idle: boolean;
  dirty: boolean;
  backup: () => void;
}
export function Backups({ title, idle, dirty, backup }: BackupsProps) {
  return (
    <section className="material-small ui-list">
      <SettingsRow
        title="Conversation backups"
        description={title ?? "Open a conversation to manage its backups."}
      >
        <Button size="small" disabled={!idle || dirty} onClick={backup} id="backupButton">
          <Archive />
          Create backup
        </Button>
      </SettingsRow>
      <p className="text-copy-13 bg-canvas px-4 py-3 text-muted">
        {dirty
          ? "Save or discard your edits before creating or restoring a backup."
          : "Context Studio backs up the current version before each save or restore."}
      </p>
    </section>
  );
}
