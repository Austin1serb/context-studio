import { Archive, ArrowLeft, ClockRewind, Copy, Cross, Trash } from "@nebutra/icons";
import { useEffect, useRef, useState } from "react";
import type { Backup, Rollout, Summary } from "../../shared/studio";
import { Button, IconButton, Modal } from "../ui/controls";
import { type Theme, ThemeSwitcher } from "../ui/ThemeSwitcher";
import { useToast } from "../ui/Toast";
import type { Confirmation } from "../useStudio";

function CopyValue({ label, value }: { label: string; value: string }) {
  const notify = useToast();
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      notify(`${label} copied`);
    } catch {
      notify("Copy failed. Select the text to copy it manually.", { variant: "error" });
    }
  }
  return (
    <div className="info-row">
      <dt className="text-label-13">{label}</dt>
      <dd>
        <code title={value} dir="ltr">
          {value}
        </code>
        <IconButton label={`Copy ${label}`} onClick={() => void copy()}>
          <Copy />
        </IconButton>
      </dd>
    </div>
  );
}

export function ConversationInfo({
  item,
  current,
  close,
}: {
  item: Rollout;
  current: Summary | null;
  close: () => void;
}) {
  const [doc, setDoc] = useState(current?.path === item.path ? current : null);
  const notify = useToast();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (doc) return;
    let closed = false;
    let dismiss: (() => void) | undefined;
    // Read a snapshot without switching the active editor or touching its draft.
    window.studio.open({ path: item.path }).then(
      (snapshot) => {
        if (!closed) setDoc(snapshot);
      },
      (cause) => {
        if (closed) return;
        setFailed(true);
        dismiss = notify(cause instanceof Error ? cause.message : String(cause), {
          variant: "error",
          preserve: true,
        });
      },
    );
    return () => {
      closed = true;
      dismiss?.();
    };
  }, [doc, item.path, notify]);
  const threadId = doc?.meta.threadId ?? item.threadId;
  const turns = [
    ...new Set(doc?.entries.map((entry) => entry.turnId).filter((id): id is string => Boolean(id))),
  ];
  return (
    <Modal headingId="info-title" close={close}>
      {(dismiss) => (
        <>
          <div className="modal-body">
            <div className="detail-heading">
              <h2 id="info-title" className="text-heading-20">
                Conversation info
              </h2>
              <IconButton label="Close conversation info" onClick={dismiss}>
                <Cross />
              </IconButton>
            </div>
            <dl className="info-list">
              {threadId && <CopyValue label="Thread ID" value={threadId} />}
              <CopyValue label="JSONL file path" value={item.path} />
              {turns.map((id, index) => (
                <CopyValue key={id} label={`Turn ${index + 1} ID`} value={id} />
              ))}
            </dl>
            {!doc && !failed && <p role="status">Loading turns…</p>}
          </div>
        </>
      )}
    </Modal>
  );
}

const dates = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "medium" });
const labels = { original: "Original", manual: "Manual backup", automatic: "Automatic backup" };
interface SettingsProps {
  title: string | null;
  close: () => void;
  idle: boolean;
  dirty: boolean;
  backup: () => void;
  deleteBackup: (version: Backup) => void;
  busy: boolean;
  backups: Backup[];
  restore: (id: string) => void;
  canRestore: boolean;
  theme: Theme;
  setTheme: (value: Theme) => void;
}
export function Settings({
  title,
  close,
  idle,
  dirty,
  backup,
  deleteBackup,
  busy,
  backups,
  restore,
  canRestore,
  theme,
  setTheme,
}: SettingsProps) {
  return (
    <Modal className="settings" headingId="settings-title" close={close}>
      {(dismiss) => (
        <>
          <div className="settings-wrap">
            <Button variant="tertiary" size="small" onClick={dismiss}>
              <ArrowLeft />
              Back to editor
            </Button>
            <h1 id="settings-title" className="text-heading-24">
              Settings
            </h1>
            <section className="material-small settings-row appearance">
              <div>
                <h2 className="text-heading-16">Appearance</h2>
                <p>
                  {theme === "system" ? "System default" : theme === "light" ? "Light" : "Dark"}
                </p>
              </div>
              <ThemeSwitcher value={theme} onChange={setTheme} />
            </section>
            <section className="material-small ui-list">
              <div className="settings-row">
                <div>
                  <h2 className="text-heading-16">Conversation backups</h2>
                  <p>{title ?? "Open a conversation to manage its backups."}</p>
                </div>
                <Button size="small" disabled={!idle || dirty} onClick={backup} id="backupButton">
                  <Archive />
                  Create backup
                </Button>
              </div>
              <p className="settings-note text-copy-13">
                {dirty
                  ? "Save or discard your edits before creating or restoring a backup."
                  : "Context Studio backs up the current version before each save or restore."}
              </p>
            </section>
            {title && (
              <>
                <h2 className="text-heading-16 versions-title">Version history</h2>
                <ul className="versions material-small ui-list">
                  {backups.length === 0 && <li>No backups yet.</li>}
                  {backups.map((version, index) => (
                    <li className="settings-row" key={version.id}>
                      <ClockRewind size={16} />
                      <div>
                        <strong>{labels[version.kind]}</strong>
                        <p className="text-copy-13">{dates.format(new Date(version.createdAt))}</p>
                      </div>
                      <div className="version-actions">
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
            )}
          </div>
        </>
      )}
    </Modal>
  );
}

export function ConfirmationDialog({ title, description, action, close, accept }: Confirmation) {
  const confirmed = useRef(false);
  return (
    <Modal
      headingId="confirm-title"
      close={() => {
        close();
        if (confirmed.current) accept();
      }}
    >
      {(dismiss) => (
        <>
          <div className="modal-body">
            <h2 id="confirm-title" className="text-heading-20">
              {title}
            </h2>
            <p>{description}</p>
          </div>
          <div className="modal-actions">
            <Button onClick={dismiss}>Cancel</Button>
            <Button
              variant="danger"
              onClick={() => {
                confirmed.current = true;
                dismiss();
              }}
            >
              {action}
            </Button>
          </div>
        </>
      )}
    </Modal>
  );
}
