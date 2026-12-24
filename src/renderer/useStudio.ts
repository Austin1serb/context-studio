import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Backup, Entry, Rollout, Summary } from "../shared/studio";
import { useToast } from "./ui/Toast";

export interface Confirmation {
  title: string;
  description: string;
  action: string;
  accept: () => void;
  close: () => void;
}
export interface Draft {
  edits: Map<string, string>;
  deletions: Set<string>;
}
const emptyDraft: Draft = { edits: new Map(), deletions: new Set() };

function selectedRollout(items: Rollout[] | null, doc: Summary | null) {
  if (!items || !doc) return;
  return (
    items.find((item) => item.isCurrentSegment && item.threadId === doc.meta.threadId) ??
    items.find((item) => item.path === doc.path)
  );
}

function isStale(doc: Summary, item: Rollout) {
  return (
    doc.path !== item.path ||
    doc.mtimeMs !== item.mtimeMs ||
    doc.size !== item.size ||
    JSON.stringify(doc.sharedRange) !== JSON.stringify(item.sharedRange)
  );
}

function useDirtyGuard(dirty: boolean) {
  useLayoutEffect(() => {
    if (!dirty) return;
    function preventDiscard(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener("beforeunload", preventDiscard);
    return () => window.removeEventListener("beforeunload", preventDiscard);
  }, [dirty]);
}

export function useStudio() {
  const [current, setCurrent] = useState<Summary | null>(null);
  const [draft, setDraft] = useState(emptyDraft);
  const [backups, setBackups] = useState<Backup[]>([]);
  const [items, setItems] = useState<Rollout[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const notify = useToast();
  const fail = useCallback(
    (error: unknown) => {
      notify(error instanceof Error ? error.message : String(error), {
        variant: "error",
        preserve: true,
      });
    },
    [notify],
  );
  useEffect(() => {
    if (error) return notify(error, { variant: "error", preserve: true });
  }, [error, notify]);
  const dirty = Boolean(draft.edits.size || draft.deletions.size);
  useDirtyGuard(dirty);
  const polling = useRef(false);
  const generation = useRef(0);

  // Typing must cancel a pending automatic reload, but not a backup listing.
  const backupRequest = useRef(0);

  const replace = useCallback(
    (doc: Summary, resetFilters: boolean) => {
      setCurrent(doc);
      setDraft(emptyDraft);
      setBackups([]);
      if (resetFilters) setRevision((previous) => previous + 1);
      generation.current++;
      const request = ++backupRequest.current;
      window.studio
        .backups({ path: doc.path })
        .then((data) => {
          if (request === backupRequest.current) setBackups(data.backups);
        })
        .catch((err) => {
          if (request === backupRequest.current) fail(err);
        });
    },
    [fail],
  );

  // Discard older poll responses if a foreground action or edit happened in flight.
  const refresh = useCallback(async () => {
    if (polling.current || busy) return;
    const version = generation.current;
    polling.current = true;
    try {
      const data = await window.studio.rollouts();
      if (version !== generation.current) return;
      setItems(data.rollouts);
      setError(null);
      if (!current) return;
      const item = selectedRollout(data.rollouts, current);
      if (!item) return;
      if (item.error) {
        setCurrent({ ...current, stale: true });
        return;
      }
      const changed = isStale(current, item);
      if (changed && item.status.idle && !dirty) {
        setCurrent({ ...current, stale: true });
        const fresh = await window.studio.open({ path: item.path });
        // A new segment can reuse entry IDs. Reset its editor, but keep the
        // current view mounted for ordinary appends to the same file.
        if (version === generation.current) replace(fresh, fresh.path !== current.path);
        return;
      }
      const stale = Boolean(current.stale || changed);
      if (
        stale !== Boolean(current.stale) ||
        item.status.idle !== current.status.idle ||
        item.status.activeTurnId !== current.status.activeTurnId
      ) {
        setCurrent({ ...current, status: item.status, stale });
      }
    } catch (err) {
      if (version === generation.current)
        setError(err instanceof Error ? err.message : String(err));
    } finally {
      polling.current = false;
    }
  }, [current, dirty, busy, replace]);

  const latestRefresh = useRef(refresh);
  useLayoutEffect(() => {
    latestRefresh.current = refresh;
  }, [refresh]);
  useEffect(() => {
    void latestRefresh.current();
    const timer = setInterval(() => {
      void latestRefresh.current();
    }, 1500);
    return () => clearInterval(timer);
  }, []);

  async function run(operation: () => Promise<void>) {
    if (busy) return;
    generation.current++;
    setBusy(true);
    try {
      await operation();
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  }

  function edit(entry: Entry, text: string) {
    generation.current++;
    setDraft((previous) => {
      const edits = new Map(previous.edits);
      if (text === entry.text) edits.delete(entry.id);
      else edits.set(entry.id, text);
      return { ...previous, edits };
    });
  }

  function toggleDeletion(entry: Entry) {
    generation.current++;
    setDraft((previous) => {
      const edits = new Map(previous.edits);
      const deletions = new Set(previous.deletions);
      if (deletions.has(entry.id)) deletions.delete(entry.id);
      else {
        deletions.add(entry.id);
        edits.delete(entry.id);
      }
      return { edits, deletions };
    });
  }

  function open({ path }: { path: string }) {
    const load = () => void run(async () => replace(await window.studio.open({ path }), true));
    if (!dirty) return load();
    setConfirmation({
      title: "Discard unsaved changes?",
      description: "Your edits to this conversation will be lost.",
      action: "Discard changes",
      accept: load,
      close: () => setConfirmation(null),
    });
  }

  function backup() {
    if (!current) return;
    void run(async () => {
      const result = await window.studio.createBackup({
        path: current.path,
        expectedHash: current.hash,
      });
      backupRequest.current++;
      setBackups(result.backups);
      notify("Backup created", { variant: "success" });
    });
  }

  const stale = Boolean(current?.stale);
  const idle = Boolean(current?.status.idle && !busy && !stale);
  const canSave = Boolean(idle && dirty && current?.validation.ok && !current.historyError);
  const canRestore = Boolean(idle && !dirty && backups.length && !current?.historyError);

  function deleteBackup(version: Backup) {
    if (!current || busy) return;
    const created = new Date(version.createdAt).toLocaleString(undefined, {
      dateStyle: "medium",
      timeStyle: "medium",
    });
    setConfirmation({
      title: version.kind === "original" ? "Delete the original backup?" : "Delete this backup?",
      description: `The version from ${created} will be permanently deleted. Your current conversation and other backups won’t change.`,
      action: "Delete backup",
      close: () => setConfirmation(null),
      accept: () =>
        void run(async () => {
          const result = await window.studio.deleteBackup({
            path: current.path,
            threadId: current.meta.threadId,
            backupId: version.id,
          });
          backupRequest.current++;
          setBackups(result.backups);
          notify("Backup deleted", { variant: "success" });
        }),
    });
  }

  function restore(backupId: string) {
    if (!current || !canRestore || !backupId) return;
    setConfirmation({
      title: "Restore this version?",
      description: "The current conversation will be backed up before it is replaced.",
      action: "Restore version",
      close: () => setConfirmation(null),
      accept: () =>
        void run(async () => {
          const result = await window.studio.restore({
            path: current.path,
            expectedHash: current.hash,
            threadId: current.meta.threadId,
            backupId,
          });
          replace(result.summary, false);
          notify("Backup restored", { variant: "success" });
        }),
    });
  }

  function save() {
    if (!current || !canSave) return;
    void run(async () => {
      const result = await window.studio.save({
        path: current.path,
        expectedHash: current.hash,
        patches: Array.from(draft.edits, ([id, text]) => ({ id, text })),
        deletions: [...draft.deletions],
      });
      replace(result.summary, false);
      notify("Changes saved", { variant: "success" });
    });
  }

  return {
    current,
    active: selectedRollout(items, current),
    revision,
    items,
    unavailable: Boolean(error),
    confirmation,
    busy,
    idle,
    dirty,
    stale,
    canSave,
    canRestore,
    backups,
    draft,
    actions: { open, backup, deleteBackup, restore, save, edit, toggleDeletion, fail },
  };
}
