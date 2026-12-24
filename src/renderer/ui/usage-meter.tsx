export function UsageMeter({ percent }: { percent: number }) {
  return (
    <meter
      className="ui-usage-meter h-3"
      aria-label="Estimated context usage"
      min={0}
      max={100}
      value={percent}
    />
  );
}
