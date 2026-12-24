import * as icons from "@nebutra/icons";
import { memo, type ReactNode, useRef, useState } from "react";
import { SearchInput } from "../ui/controls";
import { PencilOff, Plug } from "../ui/custom-icons";
import { useToast } from "../ui/toast";

const collator = new Intl.Collator("en", { numeric: true });
const catalog = Object.entries({ ...icons, PencilOff, Plug }).sort(([a], [b]) =>
  collator.compare(a, b),
);

function iconLabel(name: string) {
  const [first, ...words] = name.split(/(?=[A-Z])/);
  return words.reduce<ReactNode>(
    (label, word) => (
      <>
        {label}
        <wbr />
        {word}
      </>
    ),
    first,
  );
}

export const IconGallery = memo(function IconGallery({ active }: { active: boolean }) {
  const [query, setQuery] = useState("");
  const toolbar = useRef<HTMLDivElement>(null);
  const toast = useToast();
  if (!active) return null;

  const terms = query.toLowerCase().split(/[\s_-]+/);
  const matches = catalog.filter(([name]) =>
    terms.every((term) => name.toLowerCase().includes(term)),
  );

  async function copy(name: string) {
    try {
      await navigator.clipboard.writeText(name);
      toast(`${name} copied`);
    } catch {
      toast(`Couldn’t copy ${name}. Try again.`, { variant: "error" });
    }
  }

  return (
    <>
      <div
        className="pg-icon-tools text-label-13 sticky z-1 flex items-center gap-4 bg-canvas text-muted"
        ref={toolbar}
      >
        <SearchInput
          className="max-w-90"
          aria-label="Search icons"
          placeholder="Search icons"
          value={query}
          onChange={(value) => {
            setQuery(value);
            toolbar.current?.closest("dialog")?.scrollTo({ top: 0 });
          }}
        />
        <output className="whitespace-nowrap tabular-nums">
          {matches.length} {matches.length === 1 ? "icon" : "icons"}
        </output>
        <span className="ml-auto">Click an icon to copy its name</span>
      </div>
      {matches.length === 0 ? (
        <p className="text-copy-14 py-12 text-center text-muted">
          No icons found. Try a different name.
        </p>
      ) : (
        <div className="pg-icon-grid grid gap-3">
          {matches.map(([name, Icon]) => (
            <button
              key={name}
              className="pg-icon grid min-h-26 content-start justify-items-center gap-3 rounded-control px-2 pt-6 pb-3"
              type="button"
              aria-label={`Copy ${name}`}
              onClick={() => copy(name)}
            >
              <Icon size={24} aria-hidden="true" data-count={Icon === Plug ? 3 : undefined} />
              <span className="text-label-12 text-balance wrap-anywhere text-muted">
                {iconLabel(name)}
              </span>
            </button>
          ))}
        </div>
      )}
    </>
  );
});
