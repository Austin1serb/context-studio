import { LockClosed } from "@nebutra/icons";
import type { ReactNode } from "react";
import { Badge } from "../ui/controls";
import { fmtNumber } from "./budget";
import { type EntryLabel, entrySymbol } from "./entry-presentation";

export function SummaryLabel({ children }: { children: ReactNode }) {
  return (
    <span className="entry-identity flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 wrap-anywhere">
      {children}
    </span>
  );
}

export function TokenCount({ tokens, title }: { tokens: number; title?: string }) {
  return (
    <Badge
      title={title ?? `${tokens} tokens for this query`}
      tone="gray"
      size="small"
      className="ml-auto gap-0 font-mono text-muted"
    >
      {fmtNumber(tokens)}
      <abbr className="no-underline " title="Estimated tokens">
        t
      </abbr>
    </Badge>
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
