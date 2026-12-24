import {
  Brain,
  ClockRewind,
  Code,
  Layers,
  LockClosed,
  Message,
  RefreshCounterClockwise,
  Trash,
  User,
} from "@nebutra/icons";
import { Fragment, type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import type { Entry, Summary } from "../../shared/studio";
import {
  Badge,
  Button,
  Disclosure,
  IconButton,
  ListMessage,
  SearchInput,
  SegmentedControl,
  type Tone,
  UsageMeter,
} from "../ui/controls";
import type { Draft } from "../useStudio";
import { calculateBudget, currentEntryTokens, fmtNumber } from "./budget";
import { buildTimeline, type HistoryGroup } from "./timeline";
import { toolPresentation } from "./toolPresentation";

interface Props {
  doc: Summary;
  draft: Draft;
  busy: boolean;
  edit: (entry: Entry, text: string) => void;
  toggleDeletion: (entry: Entry) => void;
  fail: (error: unknown) => void;
}
export function ContextUsage({ doc, draft }: Pick<Props, "doc" | "draft">) {
  const { projected, percent, size, delta, historyEdited, measured } = useMemo(
    () => calculateBudget(doc, draft.edits, draft.deletions),
    [doc, draft],
  );
  return (
    <div className="usage-line text-label-14 flex flex-wrap items-center gap-x-4 whitespace-nowrap text-muted tabular-nums">
      <div className="usage-active flex items-center">
        <span
          title={
            measured
              ? "Estimate based on the last reported model input and your edits."
              : "Estimated from the active entries in this local segment."
          }
        >
          <strong className="font-medium text-fg">{fmtNumber(projected)}</strong>
          {size ? ` / ${fmtNumber(size)}` : ""} tokens
        </span>
        {percent !== null && (
          <>
            <UsageMeter percent={percent} />
            <span>{percent.toFixed(1)}%</span>
          </>
        )}
      </div>
      {delta !== 0 && (
        <span id="tokenDelta" className={delta < 0 ? "text-success" : "text-warning"}>
          {delta < 0 ? "−" : "+"}
          {fmtNumber(Math.abs(delta))} tokens
        </span>
      )}
      <span id="historyTokens">
        Full history <strong className="font-medium text-fg">{fmtNumber(historyEdited)}</strong>
      </span>
    </div>
  );
}

type EntryLabel = Pick<Entry, "role" | "kind" | "toolActivity" | "toolName" | "lockedReason">;

function entrySymbol(entry: EntryLabel): { Icon: typeof Code; label: string; tone?: Tone } {
  const tool = toolPresentation(entry);
  if (tool) return { ...tool, tone: "teal" };
  if (entry.kind === "reasoning") return { Icon: Brain, label: "Reasoning", tone: "purple" };
  if (entry.kind === "compaction-summary")
    return { Icon: Layers, label: "Compaction summary", tone: "pink" };
  if (entry.role === "user") return { Icon: User, label: "User", tone: "blue" };
  return {
    Icon: entry.role === "assistant" ? Message : Code,
    label: entry.role.charAt(0).toUpperCase() + entry.role.slice(1),
  };
}

function SummaryLabel({ children }: { children: ReactNode }) {
  return (
    <span className="entry-identity flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 wrap-anywhere">
      {children}
    </span>
  );
}

function TokenCount({ tokens, title }: { tokens: number; title?: string }) {
  return (
    <span
      className="token-pill text-label-13-mono ml-auto whitespace-nowrap text-muted"
      title={title}
    >
      {fmtNumber(tokens)}
      <abbr className="no-underline" title="tokens">
        t
      </abbr>
    </span>
  );
}

export function EntrySummary({
  entry,
  tokens,
  lock,
  changed,
  deleted,
}: {
  entry: EntryLabel;
  tokens: number;
  lock?: string;
  changed?: boolean;
  deleted?: boolean;
}) {
  const { Icon, tone, label: title } = entrySymbol(entry);
  return (
    <>
      <span className="role-symbol grid size-5 flex-none place-items-center" data-tone={tone}>
        <Icon size={16} aria-hidden="true" />
      </span>
      <SummaryLabel>
        <span
          className="text-button-14"
          title={entry.toolName !== title ? entry.toolName : undefined}
        >
          {title}
        </span>
        {lock && (
          <Badge size="small" tone="amber" title={entry.lockedReason}>
            <LockClosed />
            {lock}
          </Badge>
        )}
        {(deleted || changed) && (
          <Badge size="small" tone={deleted ? "red" : "blue"}>
            {deleted ? "Pending deletion" : "Edited"}
          </Badge>
        )}
      </SummaryLabel>
      <TokenCount tokens={tokens} />
    </>
  );
}

const filters = {
  all: "All",
  message: "Messages",
  "tool-output": "Tool outputs",
};

function LockNote({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-center gap-1.5 border-t border-divider px-3 py-2.5 text-xs/5 text-muted">
      {children}
    </div>
  );
}

function EntryCard({
  entry,
  inSharedGroup,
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
  inSharedGroup: boolean;
  open: boolean;
  toggle: () => void;
  expanded: boolean;
  expand: (text?: string) => void;
}) {
  const [loading, setLoading] = useState("Load full text");
  const ref = useRef<HTMLElement>(null);
  const text = draft.edits.get(entry.id) ?? entry.text;
  const changed = draft.edits.has(entry.id);
  const deleted = draft.deletions.has(entry.id);
  const collapsed = entry.editable && !deleted && !changed && text.length > 20000 && !expanded;
  const lock =
    entry.sharedLocked && !inSharedGroup
      ? doc.historyError
        ? "Read-only"
        : "Shared · Locked"
      : entry.sharedDeleteLocked
        ? "Shared link · Cannot delete"
        : "";
  const classes = [
    "entry-card",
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
        chevron={false}
        open={open}
        toggle={toggle}
        summary={
          <EntrySummary
            entry={entry}
            tokens={currentEntryTokens(entry, draft.edits)}
            lock={lock}
            changed={changed}
            deleted={deleted}
          />
        }
        actions={
          <div className="mr-2 flex min-w-(--actions-width) flex-none items-center justify-end gap-1 text-muted">
            {!entry.editable && !entry.deletable && !lock && (
              <IconButton label="Read-only" disabled>
                <LockClosed />
              </IconButton>
            )}
            {changed && (
              <IconButton
                label="Reset text"
                className="restore"
                disabled={busy}
                onClick={() => edit(entry, entry.text)}
              >
                <RefreshCounterClockwise />
              </IconButton>
            )}
            {entry.deletable && (
              <IconButton
                label={deleted ? "Undo deletion" : "Delete entry"}
                className={deleted ? "undo" : "delete"}
                disabled={busy}
                onClick={() => toggleDeletion(entry)}
              >
                {deleted ? <ClockRewind /> : <Trash />}
              </IconButton>
            )}
          </div>
        }
      >
        {entry.textOmitted ? (
          <>
            <div className="locked-text">
              {text}
              {"\n\n… Omitted "}
              {fmtNumber(Math.max(0, (entry.textLength ?? 0) - text.length))} characters …
            </div>
            <LockNote>
              Large entry ·{" "}
              <Button
                variant="secondary"
                size="small"
                className="ml-auto"
                disabled={busy || loading === "Loading…"}
                onClick={() => void load()}
              >
                {loading}
              </Button>
            </LockNote>
          </>
        ) : collapsed ? (
          <>
            <div className="locked-text">
              {text.slice(0, 4000)}
              {"\n\n… Collapsed "}
              {fmtNumber(text.length - 4000)} characters …
            </div>
            <LockNote>
              Large output ·{" "}
              <Button variant="secondary" size="small" className="ml-auto" onClick={() => show()}>
                Load and edit
              </Button>
            </LockNote>
          </>
        ) : entry.editable && !deleted ? (
          <textarea
            className="ui-field"
            spellCheck={false}
            aria-label={`Edit ${entrySymbol(entry).label}`}
            value={text}
            disabled={busy}
            onChange={(event) => edit(entry, event.currentTarget.value)}
          />
        ) : (
          <>
            <div className="locked-text">{text}</div>
            <LockNote>
              {deleted ? <ClockRewind size={12} /> : <LockClosed size={12} />}
              {deleted
                ? "Undo deletion to keep this entry."
                : entry.lockedReason || "This record is read-only."}
            </LockNote>
          </>
        )}
      </Disclosure>
    </article>
  );
}

const batchSize = 40;

// Each visible run pages independently. A long collapsed history must never
// consume the first page of current activity.
function EntryRows({
  entries,
  active = true,
  render,
}: {
  entries: Entry[];
  active?: boolean;
  render: (entry: Entry) => ReactNode;
}) {
  const [limit, setLimit] = useState(batchSize);
  const more = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const sentinel = more.current;
    if (!active || !sentinel || limit >= entries.length) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) setLimit((n) => n + batchSize);
      },
      { root: sentinel.closest(".entry-list"), rootMargin: "0px 0px 500px" },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [active, limit, entries.length]);
  return (
    <div className="ui-list">
      {entries.slice(0, limit).map((entry) => render(entry))}
      {limit < entries.length && (
        <div ref={more} className="p-4 text-center">
          <Button size="small" onClick={() => setLimit((n) => n + batchSize)}>
            Show more entries
          </Button>
        </div>
      )}
    </div>
  );
}

function HistorySummary({ group }: { group: HistoryGroup }) {
  const compact = group.kind === "compact";
  const Icon = compact ? Layers : LockClosed;
  return (
    <>
      <Icon size={16} aria-hidden="true" />
      <SummaryLabel>
        <span className="history-label text-button-14 text-fg">
          {compact ? "Compacted context" : "Shared history"}
        </span>
        <span className="text-label-13">
          {group.entries.length < group.total && `${fmtNumber(group.entries.length)} of `}
          {fmtNumber(group.total)} {group.total === 1 ? "entry" : "entries"}
        </span>
        {compact && group.allShared && (
          <Badge size="small" tone="amber">
            <LockClosed /> Shared · Locked
          </Badge>
        )}
        {group.dirty && (
          <Badge size="small" tone="blue">
            Edited
          </Badge>
        )}
      </SummaryLabel>
      <TokenCount tokens={group.tokens} title="Estimated tokens in the entire group" />
    </>
  );
}

function toggled(previous: Set<string>, id: string) {
  const next = new Set(previous);
  if (!next.delete(id)) next.add(id);
  return next;
}

type Expansion = Map<string, string | undefined>;
const emptyExpansion: Expansion = new Map();
export function Editor(props: Props) {
  const { doc, draft } = props;
  const list = useRef<HTMLDivElement>(null);
  const [opened, setOpened] = useState(new Set<string>());
  const [closedMatches, setClosedMatches] = useState(new Set<string>());
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const filtering = filter !== "all" || query !== "";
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
  const timeline = useMemo(
    () => buildTimeline(entries, Boolean(doc.historyError), draft, filter, query),
    [entries, doc.historyError, draft, filter, query],
  );
  function resetList() {
    setClosedMatches(new Set());
    if (list.current) list.current.scrollTop = 0;
  }

  function renderEntry(entry: Entry, inSharedGroup = false) {
    return (
      <EntryCard
        key={entry.id}
        {...props}
        entry={entry}
        inSharedGroup={inSharedGroup}
        open={opened.has(entry.id)}
        toggle={() => setOpened((previous) => toggled(previous, entry.id))}
        expanded={expanded.has(entry.id)}
        expand={(text) =>
          setLoaded((previous) => ({
            hash: doc.hash,
            entries: new Map(previous.hash === doc.hash ? previous.entries : emptyExpansion).set(
              entry.id,
              text,
            ),
          }))
        }
      />
    );
  }

  function renderHistory(group: HistoryGroup) {
    const open = filtering ? !closedMatches.has(group.id) : opened.has(group.id);
    const update = filtering ? setClosedMatches : setOpened;
    return (
      <div key={group.id} className="history-group">
        <Disclosure
          open={open}
          toggle={() => update((previous) => toggled(previous, group.id))}
          summary={<HistorySummary group={group} />}
        >
          <EntryRows
            entries={group.entries}
            active={open}
            render={(entry) => renderEntry(entry, group.allShared)}
          />
        </Disclosure>
      </div>
    );
  }
  return (
    <div id="editorContent" className="flex min-h-0 flex-1 flex-col overflow-auto">
      <div className="toolbar mx-auto flex w-full flex-none items-center gap-2">
        <SearchInput
          id="entrySearch"
          aria-label="Search context"
          placeholder="Search context"
          value={query}
          onChange={(q) => {
            setQuery(q);
            resetList();
          }}
        />
        <SegmentedControl
          label="Entry type"
          options={filters}
          value={filter}
          onChange={(value) => {
            setFilter(value);
            resetList();
          }}
        />
      </div>
      <div
        id="entryList"
        className="entry-list min-h-31 flex-1 overflow-auto overscroll-contain"
        ref={list}
      >
        {!timeline.length ? (
          <ListMessage>No matching entries</ListMessage>
        ) : (
          <>
            {doc.meta.isFork && <div className="timeline-divider">After fork</div>}
            {timeline.map(({ id, history, activity }) => (
              <Fragment key={id}>
                {history.length > 0 && (
                  <div className="material-small ui-list history-list">
                    {history.map(renderHistory)}
                  </div>
                )}
                {activity.length > 0 && (
                  <>
                    {history.length > 0 && <h2 className="timeline-divider">Current activity</h2>}
                    <div className="material-small">
                      <EntryRows entries={activity} render={renderEntry} />
                    </div>
                  </>
                )}
              </Fragment>
            ))}
          </>
        )}
      </div>
    </div>
  );
}
