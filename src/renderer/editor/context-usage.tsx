import { useMemo } from "react";
import type { Summary } from "../../shared/studio";
import { UsageMeter } from "../ui/controls";
import type { Draft } from "../use-studio";
import { calculateBudget, fmtNumber } from "./budget";

export function ContextUsage({ doc, draft }: { doc: Summary; draft: Draft }) {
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
