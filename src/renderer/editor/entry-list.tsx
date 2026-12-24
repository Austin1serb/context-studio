import { type ReactNode, useEffect, useRef, useState } from "react";
import type { Entry } from "../../shared/studio";
import { Button } from "../ui/controls";

const batchSize = 40;

// Each visible run pages independently. A long collapsed history must never
// consume the first page of current activity.
export function EntryList({
  entries,
  active = true,
  render,
}: {
  entries: Entry[];
  active?: boolean;
  render: (entry: Entry) => ReactNode;
}) {
  const [limit, setLimit] = useState(batchSize);
  const more = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const sentinel = more.current;
    if (!active || !sentinel || limit >= entries.length) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) setLimit((n) => n + batchSize);
      },
      { root: sentinel.closest(".entry-list"), rootMargin: "0px 0px 500px" },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [active, limit, entries.length]);
  return (
    <div className="ui-list">
      {entries.slice(0, limit).map((entry) => render(entry))}
      {limit < entries.length && (
        <div ref={more} className="p-4 text-center">
          <Button size="small" onClick={() => setLimit((n) => n + batchSize)}>
            Show more entries
          </Button>
        </div>
      )}
    </div>
  );
}
