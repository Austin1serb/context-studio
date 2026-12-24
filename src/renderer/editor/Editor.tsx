import {
  Brain,
  ClockRewind,
  Code,
  LockClosed,
  Message,
  RefreshCounterClockwise,
  Terminal,
  Trash,
  User,
} from "@nebutra/icons";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Entry, Summary } from "../../shared/studio";
import { Badge, Button, Disclosure, IconButton, SearchInput, UsageMeter } from "../ui/controls";
import type { Draft } from "../useStudio";
import { calculateBudget, currentEntryTokens, fmtNumber, matchesEntryFilter } from "./budget";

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

interface Props {
  doc: Summary;
  draft: Draft;
  busy: boolean;
  edit: (entry: Entry, text: string) => void;
  toggleDeletion: (entry: Entry) => void;
  fail: (error: unknown) => void;
}
function ContextUsage({ doc, draft }: Pick<Props, "doc" | "draft">) {
  const { projected, percent, size, delta, historyEdited, measured } = useMemo(
    () => calculateBudget(doc, draft.edits, draft.deletions),
    [doc, draft],
  );
  return (
    <div className="context-strip text-label-13">
      <div className="usage-line">
        <span
          title={
            measured
              ? "Estimate based on the last reported model input and your edits."
              : "Estimated from the active entries in this local segment."
          }
        >
          <strong>{fmtNumber(projected)}</strong>
          {size ? ` / ${fmtNumber(size)}` : ""} tokens
        </span>
        {percent !== null && (
          <>
            <UsageMeter percent={percent} />
            <span>{percent.toFixed(1)}%</span>
          </>
        )}
        {delta !== 0 && (
          <span id="tokenDelta" className={delta < 0 ? "saved" : "added"}>
            {delta < 0 ? "−" : "+"}
            {fmtNumber(Math.abs(delta))} tokens
          </span>
        )}
        <span id="historyTokens">
          Full history <strong>{fmtNumber(historyEdited)}</strong>
        </span>
      </div>
    </div>
  );
}

function HistoryNote({ doc }: { doc: Summary }) {
  const hints = [];
  if (doc.meta.inheritsHistory && !doc.meta.isFork)
    hints.push("Only local entries are shown. Earlier history lives in another conversation.");
  if (doc.historyError) hints.push(`Read-only. ${doc.historyError}`);
  return hints.length ? <div id="historyNote">{hints.join(" ")}</div> : null;
}

function entryIcon(entry: Entry) {
  if (entry.kind === "reasoning") return Brain;
  if (entry.kind === "tool-output") return Terminal;
  if (entry.role === "user") return User;
  if (entry.role === "assistant") return Message;
  return Code;
}

const filters = {
  all: "All",
  message: "Messages",
  "tool-output": "Tool outputs",
};
function EntryCard({
  entry,
  doc,
  draft,
  busy,
  edit,
  toggleDeletion,
  fail,
  open,
  toggle,
  expanded,
  expand,
}: Props & {
  entry: Entry;
  open: boolean;
  toggle: () => void;
  expanded: boolean;
  expand: (text?: string) => void;
}) {
  const [loading, setLoading] = useState("Load full text");
  const ref = useRef<HTMLElement>(null);
  const title =
    entry.kind === "tool-output"
      ? entry.toolName || "Tool output"
      : entry.role.charAt(0).toUpperCase() + entry.role.slice(1);
  const text = draft.edits.get(entry.id) ?? entry.text;
  const changed = draft.edits.has(entry.id);
  const deleted = draft.deletions.has(entry.id);
  const collapsed = entry.editable && !deleted && !changed && text.length > 20000 && !expanded;
  const RoleIcon = entryIcon(entry);
  const lock = entry.sharedLocked
    ? doc.historyError
      ? "Read-only"
      : "Shared · Locked"
    : entry.sharedDeleteLocked
      ? "Shared link · Cannot delete"
      : "";
  const meta = [
    entry.contextScope === "compact" && "Compacted",
    (entry.contentPartCount ?? 0) > 1 && `${entry.contentPartCount} parts`,
  ]
    .filter(Boolean)
    .join(" · ");
  const classes = [
    "entry-card",
    entry.sharedLocked && "shared-locked",
    changed && "changed",
    deleted && "deleted",
    !entry.editable && !entry.deletable && "locked",
  ];
  function show(fullText?: string) {
    expand(fullText);
    requestAnimationFrame(() => ref.current?.scrollIntoView({ block: "center" }));
  }
  async function load() {
    setLoading("Loading…");
    try {
      show((await window.studio.entry({ path: doc.path, entryId: entry.id })).text);
    } catch (error) {
      fail(error);
      setLoading("Try again");
    }
  }
  return (
    <article
      data-kind={entry.kind}
      className={classes.filter(Boolean).join(" ")}
      data-id={entry.id}
      ref={ref}
    >
      <Disclosure
        open={open}
        toggle={toggle}
        summary={
          <>
            <span className="entry-identity">
              <span className="entry-role">
                <span className="role-symbol" data-role={entry.role}>
                  <RoleIcon size={15} />
                </span>
                {title}
              </span>
              {lock && (
                <Badge tone="amber" title={entry.lockedReason}>
                  <LockClosed size={12} />
                  {lock}
                </Badge>
              )}
              <span className="entry-meta">{meta}</span>
            </span>
            <span className="token-pill">
              {deleted ? "Pending deletion · " : ""}
              {fmtNumber(currentEntryTokens(entry, draft.edits))}
              <abbr title="tokens">t</abbr>
            </span>
          </>
        }
        actions={
          (changed || entry.deletable) && (
            <div className="entry-actions">
              {changed && (
                <IconButton
                  label="Reset text"
                  className="restore"
                  disabled={busy}
                  onClick={() => edit(entry, entry.text)}
                >
                  <RefreshCounterClockwise size={15} />
                </IconButton>
              )}
              {entry.deletable && (
                <IconButton
                  label={deleted ? "Undo deletion" : "Delete entry"}
                  className="delete"
                  disabled={busy}
                  onClick={() => toggleDeletion(entry)}
                >
                  {deleted ? <ClockRewind size={15} /> : <Trash size={15} />}
                </IconButton>
              )}
            </div>
          )
        }
      >
        {entry.textOmitted ? (
          <>
            <div className="locked-text">
              {text}
              {"\n\n… Omitted "}
              {fmtNumber(Math.max(0, (entry.textLength ?? 0) - text.length))} characters …
            </div>
            <div className="lock-note">
              Large entry ·{" "}
              <Button
                variant="secondary"
                size="small"
                className="load-full"
                disabled={busy || loading === "Loading…"}
                onClick={() => void load()}
              >
                {loading}
              </Button>
            </div>
          </>
        ) : collapsed ? (
          <>
            <div className="locked-text">
              {text.slice(0, 4000)}
              {"\n\n… Collapsed "}
              {fmtNumber(text.length - 4000)} characters …
            </div>
            <div className="lock-note">
              Large output ·{" "}
              <Button variant="secondary" size="small" className="expand" onClick={() => show()}>
                Load and edit
              </Button>
            </div>
          </>
        ) : entry.editable && !deleted ? (
          <textarea
            spellCheck={false}
            aria-label={`Edit ${title}`}
            value={text}
            disabled={busy}
            onChange={(event) => edit(entry, event.currentTarget.value)}
          />
        ) : (
          <>
            <div className="locked-text">{text}</div>
            <div className="lock-note">
              <LockClosed size={13} />{" "}
              {deleted
                ? "Undo deletion to keep this entry."
                : entry.lockedReason || "This record is read-only."}
            </div>
          </>
        )}
      </Disclosure>
    </article>
  );
}

const batchSize = 40;
type Expansion = Map<string, string | undefined>;
const emptyExpansion: Expansion = new Map();
export function Editor(props: Props) {
  const { doc, draft } = props;
  const list = useRef<HTMLDivElement>(null);
  const [opened, setOpened] = useState(new Set<string>());
  function toggle(id: string) {
    setOpened((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(batchSize);
  const more = useRef<HTMLDivElement>(null);
  // Entry IDs can be reused after deleting records or restoring a backup.
  const [loaded, setLoaded] = useState({ hash: doc.hash, entries: emptyExpansion });
  const expanded = loaded.hash === doc.hash ? loaded.entries : emptyExpansion;
  const entries = useMemo(
    () =>
      doc.entries.map((entry) => {
        const full = expanded.get(entry.id);
        return full === undefined ? entry : { ...entry, text: full, textOmitted: false };
      }),
    [expanded, doc.entries],
  );
  const matched = useMemo(() => {
    const q = query.toLowerCase();
    return entries.filter(
      (entry) =>
        entry.inActiveContext &&
        matchesEntryFilter(entry, filter) &&
        (!q ||
          [entry.role, entry.toolName, draft.edits.get(entry.id) ?? entry.text]
            .join(" ")
            .toLowerCase()
            .includes(q)),
    );
  }, [query, filter, entries, draft.edits]);
  function resetList() {
    setLimit(batchSize);
    if (list.current) list.current.scrollTop = 0;
  }
  useEffect(() => {
    const sentinel = more.current;
    if (!sentinel || limit >= matched.length) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) setLimit((n) => n + batchSize);
      },
      { root: list.current, rootMargin: "0px 0px 500px" },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [limit, matched.length]);
  return (
    <div id="editorContent">
      <ContextUsage doc={doc} draft={draft} />
      {(doc.stale || !doc.validation.ok) && (
        <div id="validationBadge" className="bad" role="alert">
          {validationLabel(doc)}
        </div>
      )}
      <div className="toolbar">
        <fieldset className="filters" aria-label="Entry type">
          {Object.entries(filters).map(([id, label]) => (
            <button
              key={id}
              type="button"
              data-filter={id}
              aria-pressed={filter === id}
              onClick={() => {
                setFilter(id);
                resetList();
              }}
            >
              {label}
            </button>
          ))}
        </fieldset>
        <SearchInput
          id="entrySearch"
          aria-label="Search context"
          placeholder="Search context…"
          value={query}
          onChange={(q) => {
            setQuery(q);
            resetList();
          }}
        />
      </div>
      <HistoryNote doc={doc} />
      <div id="entryList" className="entry-list" ref={list}>
        {!matched.length ? (
          <div className="empty">No matching entries</div>
        ) : (
          <>
            {doc.meta.isFork && <div className="fork-divider">After fork</div>}
            {matched.slice(0, limit).map((entry) => (
              <EntryCard
                key={entry.id}
                {...props}
                entry={entry}
                open={opened.has(entry.id)}
                toggle={() => toggle(entry.id)}
                expanded={expanded.has(entry.id)}
                expand={(text) =>
                  setLoaded((previous) => ({
                    hash: doc.hash,
                    entries: new Map(
                      previous.hash === doc.hash ? previous.entries : emptyExpansion,
                    ).set(entry.id, text),
                  }))
                }
              />
            ))}
            {limit < matched.length && (
              <div ref={more} className="load-more">
                <Button size="small" onClick={() => setLimit((n) => n + batchSize)}>
                  Show more entries
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
