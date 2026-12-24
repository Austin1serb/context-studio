export function Spinner({ label = "Loading" }: { label?: string }) {
  return (
    <span
      className="ui-spinner inline-block size-icon-control flex-none rounded-full p-1"
      role="img"
      aria-label={label}
      title={label}
    />
  );
}
