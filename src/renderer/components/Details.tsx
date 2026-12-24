import { Archive, ArrowLeft, ClockRewind, Copy, Trash } from "@nebutra/icons";
import { useEffect, useRef, useState } from "react";
import type { Backup, Rollout, Summary } from "../../shared/studio";
import { Button, IconButton, Modal, ModalActions, ModalBody, ModalHeading } from "../ui/controls";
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
    <div className="info-row border-t border-line py-2.5">
      <dt className="text-label-13 font-medium">{label}</dt>
      <dd className="flex min-w-0 items-center justify-between gap-2.5 text-muted">
        <code className="text-label-13-mono min-w-0 truncate select-all" title={value} dir="ltr">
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
        <ModalBody>
          <ModalHeading closeLabel="Close conversation info" dismiss={dismiss}>
            <h2 id="info-title" className="text-heading-20">
              Conversation info
            </h2>
          </ModalHeading>
          <dl className="min-w-0">
            {threadId && <CopyValue label="Thread ID" value={threadId} />}
            <CopyValue label="JSONL file path" value={item.path} />
            {turns.map((id, index) => (
              <CopyValue key={id} label={`Turn ${index + 1} ID`} value={id} />
            ))}
          </dl>
          {!doc && !failed && <p role="status">Loading turns…</p>}
        </ModalBody>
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
          <div className="m-auto w-full max-w-186 px-6 py-7">
            <Button className="-ml-3 text-muted" variant="tertiary" size="small" onClick={dismiss}>
              <ArrowLeft />
              Back to editor
            </Button>
            <h1 id="settings-title" className="text-heading-24 mt-7 mb-5">
              Settings
            </h1>
            <section className="material-small settings-row mb-6">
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
              <p className="text-copy-13 bg-canvas px-4 py-3 text-muted">
                {dirty
                  ? "Save or discard your edits before creating or restoring a backup."
                  : "Context Studio backs up the current version before each save or restore."}
              </p>
            </section>
            {title && (
              <>
                <h2 className="text-heading-16 mt-7 mb-3">Version history</h2>
                <ul className="versions material-small ui-list list-none text-muted">
                  {backups.length === 0 && <li className="p-4">No backups yet.</li>}
                  {backups.map((version, index) => (
                    <li className="settings-row gap-3" key={version.id}>
                      <ClockRewind size={16} />
                      <div>
                        <strong className="font-medium text-fg">{labels[version.kind]}</strong>
                        <p className="text-copy-13">{dates.format(new Date(version.createdAt))}</p>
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
          <ModalBody>
            <h2 id="confirm-title" className="text-heading-20">
              {title}
            </h2>
            <p>{description}</p>
          </ModalBody>
          <ModalActions>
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
          </ModalActions>
        </>
      )}
    </Modal>
  );
}
