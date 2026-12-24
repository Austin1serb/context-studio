import * as icons from "@nebutra/icons";
import { memo, type ReactNode, useRef, useState } from "react";
import { SearchInput } from "./controls";
import { useToast } from "./Toast";

const collator = new Intl.Collator("en", { numeric: true });
const catalog = Object.entries(icons).sort(([a], [b]) => collator.compare(a, b));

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
      <div className="pg-icon-tools text-label-13" ref={toolbar}>
        <SearchInput
          aria-label="Search icons"
          placeholder="Search icons"
          value={query}
          onChange={(value) => {
            setQuery(value);
            toolbar.current?.closest("dialog")?.scrollTo({ top: 0 });
          }}
        />
        <output>
          {matches.length} {matches.length === 1 ? "icon" : "icons"}
        </output>
        <span>Click an icon to copy its name</span>
      </div>
      {matches.length === 0 ? (
        <p className="pg-icons-empty text-copy-14">No icons found. Try a different name.</p>
      ) : (
        <div className="pg-icon-grid">
          {matches.map(([name, Icon]) => (
            <button
              key={name}
              className="pg-icon"
              type="button"
              aria-label={`Copy ${name}`}
              onClick={() => copy(name)}
            >
              <Icon size={24} aria-hidden="true" />
              <span className="text-label-12">{iconLabel(name)}</span>
            </button>
          ))}
        </div>
      )}
    </>
  );
});
