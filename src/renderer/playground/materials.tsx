import { cn } from "../../utils";

const materials = ["base", "small", "medium", "large", "tooltip", "menu", "modal", "fullscreen"];

export function Materials() {
  return (
    <ul className="pg-tiles grid list-none gap-8">
      {materials.map((name) => (
        <li
          key={name}
          className={cn(
            `material-${name}`,
            "grid min-h-36 content-center justify-items-center gap-2",
          )}
        >
          <strong className="text-heading-16 capitalize">{name}</strong>
          <code className="text-label-12-mono text-muted">material-{name}</code>
        </li>
      ))}
    </ul>
  );
}
