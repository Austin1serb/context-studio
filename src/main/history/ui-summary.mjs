import { thumbnail } from "./images.mjs";
import { mediaForEntry } from "./rollout.mjs";

const INLINE_TEXT_LIMIT = 12_000;
const PREVIEW_TEXT_LIMIT = 2_000;

export function compactUiSummary(summary) {
  return {
    ...summary,
    entries: summary.entries.map((entry) => {
      const text = String(entry.text || "");
      // A literal data URL in text is still model text. Show the original only
      // on explicit request, so the placeholder never becomes an editable draft.
      const preview = text.replace(/data:image\/[\w.+-]+;base64,[a-z0-9+/=]{64,}/gi, "[image]");
      if (preview === text && (entry.editable || text.length <= INLINE_TEXT_LIMIT)) return entry;
      return { ...entry, text: preview.slice(0, PREVIEW_TEXT_LIMIT), textLength: text.length, textOmitted: true };
    }),
  };
}

export async function findUiEntry(summary, entryId, document) {
  const entry = summary.entries.find((item) => item.id === entryId);
  if (!entry) throw Object.assign(new Error("The context entry no longer exists."), { code: "ENTRY_NOT_FOUND" });
  const detail = { id: entry.id, text: entry.text };
  if (entry.imageCount && document) {
    const { parts } = mediaForEntry(document, entry);
    // Bound the work even if a single tool result contains hundreds of images.
    const thumbnails = [];
    for (const part of parts.slice(0, 8)) {
      thumbnails.push({ position: thumbnails.length + 1, src: await thumbnail(part) });
    }
    detail.thumbnails = thumbnails;
  }
  return detail;
}
