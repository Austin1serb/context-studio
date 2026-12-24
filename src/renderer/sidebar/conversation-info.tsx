import { Copy } from "@nebutra/icons";
import { useEffect, useState } from "react";
import type { Rollout, Summary } from "../../shared/studio";
import { IconButton, Modal, ModalBody, ModalHeading } from "../ui/controls";
import { useToast } from "../ui/toast";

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
