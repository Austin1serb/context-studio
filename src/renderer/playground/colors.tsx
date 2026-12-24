import { cn } from "../../utils";
import { useToast } from "../ui/toast";

const scales = {
  background: "Backgrounds",
  gray: "Gray",
  "gray-alpha": "Gray alpha",
  blue: "Blue",
  red: "Red",
  amber: "Amber",
  green: "Green",
  teal: "Teal",
  purple: "Purple",
  pink: "Pink",
};
const steps = Array.from({ length: 10 }, (_, i) => (i + 1) * 100);
const guide = [
  ["100–300", "Subtle fills"],
  ["400–600", "Borders"],
  ["700–800", "Strong fills"],
  ["900–1000", "Text and icons"],
];
const roles = [
  ["surface", "Fields and lists"],
  ["canvas", "Workspace"],
  ["fg", "Primary text"],
  ["muted", "Secondary text"],
  ["border", "Outlines"],
  ["shell-border", "Panel edges"],
  ["divider", "Row separators"],
  ["hover", "Hover fill"],
  ["selected", "Current thread"],
  ["focus", "Keyboard focus"],
  ["accent", "Edits and active user icon"],
  ["tool", "Active tool icon"],
  ["reasoning", "Active reasoning icon"],
  ["summary", "Active summary icon"],
  ["success", "Tokens saved"],
  ["warning", "Shared locks"],
  ["danger", "Deletion"],
  ["danger-bg", "Destructive hover"],
];

function Swatch({ token, description }: { token: string; description?: string }) {
  const toast = useToast();
  const variable = `var(--${token})`;
  function raw(button: HTMLButtonElement) {
    return getComputedStyle(button).getPropertyValue(`--${token}`).trim();
  }
  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      toast(`${value} copied`);
    } catch {
      toast("Couldn’t copy the color. Try again.", { variant: "error" });
    }
  }
  return (
    <button
      type="button"
      className="pg-color flex items-center gap-3 rounded-sm text-left"
      aria-label={`Copy ${variable}${description ? `, ${description}` : ""}`}
      title={variable}
      onPointerEnter={({ currentTarget }) => {
        currentTarget.title = `${variable} · ${raw(currentTarget)}`;
      }}
      onClick={(event) => void copy(event.shiftKey ? raw(event.currentTarget) : variable)}
      onContextMenu={(event) => {
        event.preventDefault();
        void copy(raw(event.currentTarget));
      }}
    >
      <span
        className={cn("pg-chip h-10 rounded-sm", description ? "w-10 flex-none" : "flex-1")}
        style={{ backgroundColor: variable }}
      />
      {description && (
        <span>
          <code className="text-label-12-mono">--{token}</code>
          <span className="text-copy-13 block text-muted">{description}</span>
        </span>
      )}
    </button>
  );
}

export function Colors() {
  return (
    <>
      <h2 className="text-heading-20">Color scales</h2>
      <p className="mt-2 mb-6 text-pretty text-muted">
        Click a swatch to copy its CSS variable. Right-click or press Shift + Enter for the current
        value.
      </p>
      <div className="grid gap-5">
        <div
          className="pg-scale pg-steps text-label-12-mono -mb-3 text-center text-muted"
          aria-hidden="true"
        >
          <span />
          {steps.map((step) => (
            <span key={step}>{step}</span>
          ))}
        </div>
        {Object.entries(scales).map(([scale, label]) => (
          <div className="pg-scale" key={scale}>
            <h3 className="text-button-14">{label}</h3>
            {(scale === "background" ? steps.slice(0, 2) : steps).map((step) => (
              <Swatch key={step} token={`ds-${scale}-${step}`} />
            ))}
          </div>
        ))}
      </div>
      <dl className="pg-guide mt-7 mb-8 grid gap-5 border-y border-shell-border py-5">
        {guide.map(([range, purpose]) => (
          <div key={range}>
            <dt className="font-medium">{range}</dt>
            <dd className="text-muted">{purpose}</dd>
          </div>
        ))}
      </dl>
      <h2 className="text-heading-20">Semantic colors</h2>
      <p className="mt-2 mb-6 text-pretty text-muted">
        Choose a role to keep the same meaning across themes.
      </p>
      <div className="pg-tiles grid gap-5">
        {roles.map(([token, description]) => (
          <Swatch key={token} token={token} description={description} />
        ))}
      </div>
    </>
  );
}
