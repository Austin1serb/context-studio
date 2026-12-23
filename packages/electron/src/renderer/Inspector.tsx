import { Check, ClockRewind } from "@nebutra/icons";
import type { ReactNode } from "react";
import type { Backup, Summary } from "../shared/studio";
import { analyzePrefixReuse, calculateBudget, fmtBytes, fmtNumber } from "./budget";
import { Badge, Button, Select } from "./ui/controls";
import "./inspector.css";

interface InspectorProps {
  current: Summary | null;
  stale: boolean;
  edits: ReadonlyMap<string, string>;
  deletions: ReadonlySet<string>;
  backups: readonly Backup[];
  canRestore: boolean;
  restore: (backupId: string) => void;
}

type Budget = ReturnType<typeof calculateBudget>;
type Prefix = ReturnType<typeof analyzePrefixReuse>;

function Metric({ label, id, children }: { label: string; id?: string; children: ReactNode }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd id={id}>{children}</dd>
    </div>
  );
}

function cacheStats(usage?: { input_tokens: number; cached_input_tokens: number }) {
  const input = Math.max(0, Number(usage?.input_tokens) || 0);
  const cached = Math.min(input, Math.max(0, Number(usage?.cached_input_tokens) || 0));
  const rate = input ? `${((cached / input) * 100).toFixed(1)}%` : "Unavailable";
  return { input, cached, rate };
}

function ReportedUsage({ current }: { current: Summary | null }) {
  const usage = current?.usage;
  if (!usage?.last_token_usage) {
    return (
      <p>
        {current ? "No token usage recorded for this thread." : "Choose a thread to view usage."}
      </p>
    );
  }
  const reference = usage.reference_input_usage ?? usage.last_token_usage;
  const { input, cached, rate } = cacheStats(reference);
  const limit = usage.model_context_window || current?.meta.contextWindow;
  return (
    <dl>
      <Metric label="Last input">{fmtNumber(input)}</Metric>
      <Metric label="Cached input">{fmtNumber(cached)}</Metric>
      <Metric label="Uncached input">{fmtNumber(input - cached)}</Metric>
      <Metric label="Cache hit rate">{rate}</Metric>
      <Metric label="Session hit rate">{cacheStats(usage.total_token_usage).rate}</Metric>
      <Metric label="Last output">{fmtNumber(reference.output_tokens)}</Metric>
      <Metric label="Context window">{limit ? fmtNumber(limit) : "—"}</Metric>
    </dl>
  );
}

function budgetNote(budget: Budget | null, stale: boolean) {
  if (!budget) return "Based on the last request. Older history is counted only once.";
  if (stale) return "The file or its shared history changed. Reload to refresh the estimate.";
  const { measured, inactiveChanges } = budget;
  const note = measured
    ? `Last input was ${fmtNumber(measured)} tokens. Other input includes instructions, tools, skills and estimation error.`
    : "Estimates update when Codex records token usage.";
  return inactiveChanges
    ? `${note} Archived edits (${inactiveChanges}) do not affect projected input.`
    : note;
}

const ticks = Array.from({ length: 44 }, (_, index) => index + 1);

function UsageMeter({ percent }: { percent: number | null }) {
  const filled = percent ? Math.max(1, Math.round((ticks.length * percent) / 100)) : 0;
  return (
    <div className="usage-meter" id="budgetRing">
      <div className="usage-ticks" aria-hidden="true">
        {ticks.map((tick) => (
          <span key={tick} data-used={tick <= filled} />
        ))}
      </div>
      <span id="budgetPercent">{percent == null ? "—" : `${percent.toFixed(1)}%`}</span>
    </div>
  );
}

function BudgetMetrics({
  budget,
  limit,
  stale,
}: {
  budget: Budget | null;
  limit: number | null | undefined;
  stale: boolean;
}) {
  let history = "—";
  let saved = "—";
  let external = "—";
  if (budget) {
    history = fmtNumber(budget.history);
    if (budget.history !== budget.historyEdited) history += ` → ${fmtNumber(budget.historyEdited)}`;
    saved = fmtNumber(budget.saved);
    if (budget.saved && budget.original)
      saved += ` (${((budget.saved / budget.original) * 100).toFixed(1)}%)`;
    external = budget.external === null ? "Unknown" : `≈ ${fmtNumber(budget.external)}`;
  }
  return (
    <section>
      <h2 className="text-heading-16">Context usage</h2>
      <div className="usage-figure">
        <span className="text-label-13">Projected input</span>
        <div>
          <strong id="projectedTokens">{budget ? fmtNumber(budget.projected) : "—"}</strong>
          {limit ? <span> / {fmtNumber(limit)}</span> : null}
        </div>
        <UsageMeter percent={budget?.percent ?? null} />
      </div>
      <dl>
        <Metric label="Full history" id="historyTokens">
          {history}
        </Metric>
        <Metric label="Active history" id="editedTokens">
          {budget ? fmtNumber(budget.activeEdited) : "—"}
        </Metric>
        <Metric label="Tokens saved" id="savedTokens">
          {budget?.saved ? <span className="usage-saved">{saved}</span> : saved}
        </Metric>
        <Metric label="Other input (est.)" id="externalTokens">
          {external}
        </Metric>
      </dl>
      <p id="budgetNote" className={stale ? "usage-stale" : undefined}>
        {budgetNote(budget, stale)}
      </p>
    </section>
  );
}

function CacheImpact({ prefix }: { prefix: Prefix | null }) {
  const tone = prefix?.kind === "broken" ? "amber" : prefix?.kind === "suffix" ? "blue" : "gray";
  return (
    <section>
      <div className="usage-title">
        <h3>Cache impact</h3>
        <Badge id="prefixReuseBadge" tone={tone}>
          {prefix?.badge ?? "Unchanged"}
        </Badge>
      </div>
      <dl>
        <Metric label="Shared prefix" id="prefixReuseTokens">
          {prefix ? `≈ ${fmtNumber(prefix.preservedTokens)} tokens` : "—"}
        </Metric>
        <Metric label="Prefix retained (est.)" id="prefixReuseRatio">
          {prefix ? `${prefix.ratio.toFixed(1)}%` : "—"}
        </Metric>
      </dl>
      <p id="prefixReuseDetail">{prefix?.detail ?? "Estimates update as you edit."}</p>
      <p>
        Estimates use the order of saved messages. System prompts, tools, skills and server cache
        state can affect actual cache hits.
      </p>
    </section>
  );
}

function BackupControls({
  backups,
  canRestore,
  restore,
}: Pick<InspectorProps, "backups" | "canRestore" | "restore">) {
  return (
    <section>
      <h3>Backups</h3>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const id = new FormData(event.currentTarget).get("version");
          if (canRestore && typeof id === "string" && id) restore(id);
        }}
      >
        <Select
          id="backupVersions"
          key={backups[0]?.id}
          name="version"
          controlSize="small"
          aria-label="Backup version"
          disabled={!backups.length}
        >
          {backups.length ? (
            backups.map((backup) => (
              <option key={backup.id} value={backup.id}>
                {backup.kind === "original" ? "Original" : "Manual backup"} ·{" "}
                {new Date(backup.createdAt).toLocaleString("en-US")} · {fmtBytes(backup.size)}
              </option>
            ))
          ) : (
            <option value="">No backups yet</option>
          )}
        </Select>
        <Button
          type="submit"
          id="restoreButton"
          variant="secondary"
          size="small"
          disabled={!canRestore || !backups.length}
        >
          <ClockRewind size={14} /> Restore selected backup
        </Button>
      </form>
      <p>The first save backs up the original. Use Back up to keep later versions.</p>
    </section>
  );
}

const checks = [
  "Check for changes on disk",
  "Check for a running turn",
  "Match tool calls and results",
  "Protect shared history and sync the local transcript",
];

export function Inspector({ current, stale, edits, deletions, ...backupProps }: InspectorProps) {
  return (
    <div className="inspector">
      <BudgetMetrics
        budget={current && calculateBudget(current, edits, deletions)}
        limit={current?.usage?.model_context_window || current?.meta.contextWindow}
        stale={stale}
      />
      <CacheImpact prefix={current && analyzePrefixReuse(current, edits, deletions)} />
      <section id="actualUsage">
        <h3>Reported usage</h3>
        <ReportedUsage current={current} />
      </section>
      <BackupControls {...backupProps} />
      <section>
        <h3>Save checks</h3>
        <ul id="guardrailList">
          {checks.map((check) => (
            <li key={check}>
              <Check size={14} />
              {check}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
