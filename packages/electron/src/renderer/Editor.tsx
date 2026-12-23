import {
  CheckCircle,
  ChevronDoubleLeft,
  ChevronDoubleRight,
  ChevronLeft,
  ChevronRight,
  ClockRewind,
  Code,
  LockClosed,
  Message,
  RefreshCounterClockwise,
  Terminal,
  Trash,
  User,
} from "@nebutra/icons";
import { useMemo, useRef, useState } from "react";
import type { Entry, Summary } from "../shared/studio";
import { currentEntryTokens, fmtNumber, matchesEntryFilter, matchesEntryScope } from "./budget";
import { Badge, Button, IconButton, Input, SearchInput, StatusDot } from "./ui/controls";
import type { Draft } from "./useStudio";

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
  if (doc.validation.ok) return "Validated";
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
  title: string;
  subagent: boolean;
  draft: Draft;
  busy: boolean;
  edit: (entry: Entry, text: string) => void;
  toggleDeletion: (entry: Entry) => void;
  fail: (error: unknown) => void;
}
function FileHeader({ doc, title, subagent }: Pick<Props, "doc" | "title" | "subagent">) {
  const { status, meta } = doc;
  const idle = status.idle
    ? subagent
      ? "Idle · Subagent history"
      : "Idle"
    : `Running · ${status.activeTurnId || "active"}${subagent ? " · Subagent" : ""}`;
  return (
    <div className="file-header">
      <div>
        <div className="file-title-row">
          <h2 className="text-heading-20" id="fileTitle" title={title}>
            {title}
          </h2>
          <Badge id="idleBadge" tone={status.idle ? "green" : "amber"}>
            <StatusDot tone={status.idle ? "green" : "amber"} />
            {idle}
          </Badge>
        </div>
        <p id="filePath" className="mono file-path" title={doc.path}>
          <bdi dir="ltr">{doc.path}</bdi>
        </p>
      </div>
      <div className="file-meta">
        <span id="threadId" title={meta.threadId || "unknown"}>
          {meta.threadId?.slice(-8) || "Unknown ID"}
        </span>
        <span
          id="validationBadge"
          className={`badge ${doc.stale || !doc.validation.ok ? "bad" : "ok"}`}
          title={
            meta.historyBase
              ? "Validation covers the local records only. Earlier history is inherited."
              : ""
          }
        >
          {doc.validation.ok && !doc.stale && <CheckCircle size={14} />}
          {validationLabel(doc)}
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
  else if (doc.sharedRange)
    hints.push("Another session uses part of this history. Locked entries are read-only.");
  return (
    <div id="historyNote" hidden={!hints.length}>
      {hints.join(" ")}
    </div>
  );
}

const filters = {
  all: "All",
  editable: "Editable",
  message: "Messages",
  "tool-output": "Tool outputs",
  deletable: "Deletable",
  locked: "Read-only",
};
const matchLabels: Record<string, string> = {
  matched: "Desktop match",
  ambiguous: "Multiple Desktop matches",
  "not-found": "No Desktop match",
};

function EntryCard({
  entry,
  doc,
  draft,
  busy,
  edit,
  toggleDeletion,
  fail,
  expanded,
  expand,
}: Omit<Props, "title" | "subagent"> & {
  entry: Entry;
  expanded: boolean;
  expand: (text?: string) => void;
}) {
  const [loading, setLoading] = useState("Load full text");
  const ref = useRef<HTMLElement>(null);
  const title =
    entry.kind === "tool-output"
      ? entry.toolName
      : entry.role.charAt(0).toUpperCase() + entry.role.slice(1);
  const text = draft.edits.get(entry.id) ?? entry.text;
  const changed = draft.edits.has(entry.id);
  const deleted = draft.deletions.has(entry.id);
  const collapsed = entry.editable && !deleted && !changed && text.length > 20000 && !expanded;
  const RoleIcon =
    entry.kind === "tool-output"
      ? Terminal
      : entry.role === "user"
        ? User
        : entry.role === "assistant"
          ? Message
          : Code;
  const lock = entry.sharedLocked
    ? doc.historyError
      ? "Read-only"
      : "Shared · Locked"
    : entry.sharedDeleteLocked
      ? "Shared link · Cannot delete"
      : "";
  const meta = [
    doc.contextStats.hasCompaction && entry.sourceLabel,
    matchLabels[entry.desktopDisplaySync ?? ""],
    entry.phase,
    entry.turnId && `turn ${entry.turnId.slice(0, 8)}`,
    (entry.contentPartCount ?? 0) > 1 && `${entry.contentPartCount} parts`,
  ]
    .filter(Boolean)
    .join(" · ");
  const classes = [
    "entry-card",
    entry.sharedLocked && "shared-locked",
    changed && "changed",
    deleted && "deleted",
    entry.archived && "archived",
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
      <div className="entry-head">
        <div className="entry-identity">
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
        </div>
        <div className="entry-actions">
          <span className="token-pill">
            {deleted ? "Pending deletion · " : ""}≈{" "}
            {fmtNumber(currentEntryTokens(entry, draft.edits))} tokens
          </span>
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
      </div>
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
    </article>
  );
}

function Pagination({
  count,
  page,
  pages,
  go,
}: {
  count: number;
  page: number;
  pages: number;
  go: (value: number) => void;
}) {
  return (
    <nav className="pagination" aria-label="Context pages">
      <span className="pagination-summary">
        {fmtNumber(count)} {count === 1 ? "entry" : "entries"}
      </span>
      <div className="pagination-actions">
        <IconButton
          label="First page"
          data-page-action="first"
          disabled={page === 1}
          onClick={() => go(1)}
        >
          <ChevronDoubleLeft />
        </IconButton>
        <IconButton
          label="Previous page"
          data-page-action="prev"
          disabled={page === 1}
          onClick={() => go(page - 1)}
        >
          <ChevronLeft />
        </IconButton>
        <Input
          controlSize="small"
          key={page}
          id="pageInput"
          type="number"
          min="1"
          max={pages}
          defaultValue={page}
          aria-label="Page number"
          onBlur={(event) => go(Number(event.currentTarget.value))}
          onKeyDown={(event) => {
            if (event.key === "Enter") event.currentTarget.blur();
          }}
        />
        <span>of {pages}</span>
        <IconButton
          label="Next page"
          data-page-action="next"
          disabled={page === pages}
          onClick={() => go(page + 1)}
        >
          <ChevronRight />
        </IconButton>
        <IconButton
          label="Last page"
          data-page-action="last"
          disabled={page === pages}
          onClick={() => go(pages)}
        >
          <ChevronDoubleRight />
        </IconButton>
      </div>
    </nav>
  );
}

const pageSize = 40;
type Expansion = Map<string, string | undefined>;
const emptyExpansion: Expansion = new Map();
export function Editor(props: Props) {
  const { doc, draft } = props;
  const list = useRef<HTMLDivElement>(null);
  const [scope, setScope] = useState(doc.contextStats.hasCompaction ? "compact" : "post-compact");
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [pageNumber, setPage] = useState(1);
  // Entry IDs can be reused after deleting records or restoring a backup.
  const [loaded, setLoaded] = useState({ hash: doc.hash, entries: emptyExpansion });
  const expanded = loaded.hash === doc.hash ? loaded.entries : emptyExpansion;
  const scopes = {
    compact: "Compacted",
    "post-compact": doc.contextStats.hasCompaction ? "Since compaction" : "Current history",
    "pre-compact": "Before compaction",
  };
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
        matchesEntryScope(entry, scope) &&
        matchesEntryFilter(entry, filter) &&
        (!q ||
          [entry.role, entry.toolName, draft.edits.get(entry.id) ?? entry.text]
            .join(" ")
            .toLowerCase()
            .includes(q)),
    );
  }, [query, scope, filter, entries, draft.edits]);
  const pages = Math.ceil(matched.length / pageSize);
  const page = Math.max(1, Math.min(pageNumber, pages));
  function go(value: number) {
    setPage(Math.max(1, Math.min(Math.trunc(value) || 1, pages)));
    if (list.current) list.current.scrollTop = 0;
  }
  return (
    <div id="editorContent">
      <FileHeader doc={doc} title={props.title} subagent={props.subagent} />
      <fieldset className="source-tabs" aria-label="Context source">
        {Object.entries(scopes).map(([id, label]) => {
          const count = entries.filter((entry) => matchesEntryScope(entry, id)).length;
          return (
            <button
              type="button"
              key={id}
              disabled={!count}
              aria-pressed={scope === id}
              data-scope={id}
              onClick={() => {
                setScope(id);
                go(1);
              }}
            >
              {label}
              <span className="count">{fmtNumber(count)}</span>
            </button>
          );
        })}
      </fieldset>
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
                go(1);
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
            go(1);
          }}
        />
      </div>
      <HistoryNote doc={doc} />
      <div id="entryList" className="entry-list" ref={list}>
        {!matched.length ? (
          <div className="empty">No matching entries</div>
        ) : (
          <>
            {doc.meta.isFork && page === 1 && <div className="fork-divider">After fork</div>}
            {matched.slice((page - 1) * pageSize, page * pageSize).map((entry) => (
              <EntryCard
                key={entry.id}
                {...props}
                entry={entry}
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
          </>
        )}
      </div>
      {pages > 0 && <Pagination count={matched.length} page={page} pages={pages} go={go} />}
    </div>
  );
}
