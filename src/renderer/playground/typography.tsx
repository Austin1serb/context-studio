import { cn } from "../../utils";

const typeScale = {
  heading: [72, 64, 56, 48, 40, 32, 24, 20, 16, 14],
  button: [16, 14, 12],
  label: [20, 18, 16, 14, 13, 12],
  copy: [24, 20, 18, 16, 14, 13],
};
const mono = ["label-14-mono", "label-13-mono", "label-12-mono", "copy-13-mono"];

export function Typography() {
  const samples = Object.entries(typeScale).flatMap(([kind, sizes]) =>
    sizes.map((size) => `${kind}-${size}`),
  );
  return (
    <dl>
      {[...samples, ...mono].map((name) => (
        <div key={name} className="pg-specimen grid items-center py-4">
          <dt className="text-label-12-mono text-muted">text-{name}</dt>
          <dd className={cn(`text-${name}`, "overflow-x-auto whitespace-nowrap")}>
            {name.endsWith("mono")
              ? "session.jsonl · 12,560 tokens"
              : name.startsWith("button")
                ? "Save changes"
                : name.startsWith("heading")
                  ? "Context Studio"
                  : "The thread is ready to edit."}
          </dd>
        </div>
      ))}
    </dl>
  );
}
