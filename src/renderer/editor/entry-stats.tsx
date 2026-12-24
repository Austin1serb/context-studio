import { Image, Key, PencilEdit } from "@nebutra/icons";
import type { ReactNode } from "react";
import { Badge } from "../ui/controls";
import { fmtNumber } from "./budget";
import type { EntryLabel } from "./entry-presentation";

function Indicator({ label, children }: { label: string; children: ReactNode }) {
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className="text-label-12 inline-flex items-center gap-1 tabular-nums [&>svg]:size-icon-inline"
    >
      {children}
    </span>
  );
}

export function EntryStats({
  entry,
  deleted,
  tokens,
  title = "Estimated tokens for this entry",
}: {
  entry?: EntryLabel;
  deleted?: boolean;
  tokens: number;
  title?: string;
}) {
  const images = entry?.imageCount ?? 0;

  return (
    <span className="entry-stats ml-auto inline-flex flex-none items-center gap-2 text-muted">
      {images > 0 && (
        <Indicator label={images === 1 ? "1 image" : `${fmtNumber(images)} images`}>
          <Image />
          {images > 1 && fmtNumber(images)}
        </Indicator>
      )}
      {entry?.hasEncryptedContent && (
        <Indicator label="Contains encrypted content">
          <Key />
        </Indicator>
      )}
      {entry?.editable && !deleted && (
        <Indicator label="Editable text">
          <PencilEdit />
        </Indicator>
      )}
      <Badge title={title} tone="gray" size="small" className="token-pill font-mono text-muted">
        <span>
          {fmtNumber(tokens)}
          <abbr className="no-underline" title="Estimated tokens">
            t
          </abbr>
        </span>
      </Badge>
    </span>
  );
}
