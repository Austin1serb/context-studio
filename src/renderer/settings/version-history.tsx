import { ClockRewind, Trash } from "@nebutra/icons";
import type { Backup } from "../../shared/studio";
import { Button, IconButton } from "../ui/controls";

const dates = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "medium" });
const labels = { original: "Original", manual: "Manual backup", automatic: "Automatic backup" };

export interface VersionHistoryProps {
  backups: Backup[];
  busy: boolean;
  canRestore: boolean;
  restore: (id: string) => void;
  deleteBackup: (version: Backup) => void;
}

export function VersionHistory({
  backups,
  busy,
  canRestore,
  restore,
  deleteBackup,
}: VersionHistoryProps) {
  return (
    <>
      <h2 className="text-heading-16 mt-7 mb-3">Version history</h2>
      <ul className="material-small ui-list list-none text-muted">
        {backups.length === 0 && (
          <li className="p-4 transition-fade starting:opacity-0">No backups yet.</li>
        )}
        {backups.map((version, index) => (
          <li
            className="flex flex-wrap items-center gap-3 p-4 transition-fade starting:opacity-0"
            key={version.id}
          >
            <ClockRewind size={16} />
            <div className="min-w-[min(180px,100%)] flex-1 wrap-anywhere">
              <strong className="font-medium text-fg">{labels[version.kind]}</strong>
              <p className="text-copy-13 mt-1 text-muted">
                {dates.format(new Date(version.createdAt))}
              </p>
            </div>
            <div className="ml-auto flex min-w-0 flex-none gap-2">
              <Button
                size="small"
                id={index === 0 ? "restoreButton" : undefined}
                disabled={!canRestore}
                onClick={() => restore(version.id)}
              >
                Restore
              </Button>
              <IconButton
                label={`Delete ${labels[version.kind].toLowerCase()} from ${dates.format(new Date(version.createdAt))}`}
                className="enabled:hover:bg-danger-bg enabled:hover:text-danger"
                title="Delete backup"
                disabled={busy}
                onClick={() => deleteBackup(version)}
              >
                <Trash />
              </IconButton>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
