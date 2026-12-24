import { useEffect, useState } from "react";
import type { Entry, Thumbnail } from "../../shared/studio";
import type { EntryActions } from "./entry-card";

export function EntryImages({
  entry,
  loadEntry,
}: Pick<EntryActions, "loadEntry"> & { entry: Entry }) {
  const [images, setImages] = useState<Thumbnail[]>([]);
  useEffect(() => {
    let cancelled = false;
    loadEntry(entry.id)
      .then(({ thumbnails }) => {
        if (!cancelled && thumbnails) setImages(thumbnails);
      })
      .catch(() => {
        // The placeholder remains visible if the source changed or is unavailable.
      });
    return () => {
      cancelled = true;
    };
  }, [entry.id, loadEntry]);

  const remaining = (entry.imageCount ?? 0) - images.length;
  return (
    <div className="text-label-13 flex flex-wrap items-center gap-2 px-3 pt-0.5 pb-3 text-muted">
      {images.map(({ src, position }) =>
        src ? (
          <img
            key={position}
            src={src}
            alt={`Attachment ${position} preview`}
            className="max-h-30 max-w-[min(100%,180px)] rounded-control border border-divider object-contain"
          />
        ) : (
          <span key={position}>[image]</span>
        ),
      )}
      {remaining > 0 && <span>{remaining === 1 ? "[image]" : `[image] × ${remaining}`}</span>}
    </div>
  );
}
