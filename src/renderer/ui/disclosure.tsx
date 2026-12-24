import { ChevronRight } from "@nebutra/icons";
import { type ReactNode, useId, useState } from "react";

export function Collapse({
  open,
  id,
  children,
}: {
  open: boolean;
  id?: string;
  children: ReactNode;
}) {
  return (
    <div id={id} className="ui-disclosure-body grid" inert={!open} aria-hidden={!open}>
      <div className="min-h-0 overflow-hidden">{children}</div>
    </div>
  );
}

export function Disclosure({
  open,
  toggle,
  summary,
  chevron = true,
  actions,
  children,
}: {
  open: boolean;
  toggle: () => void;
  summary: ReactNode;
  chevron?: boolean;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const id = useId();
  // Large editor fields are created on first use. Keep their selection and size on close.
  const [visited, setVisited] = useState(open);
  return (
    <>
      <div className="ui-disclosure-head flex items-center">
        <button
          type="button"
          className="ui-disclosure-trigger flex min-w-0 flex-1 items-center self-stretch text-left focus-visible:rounded-control focus-visible:-outline-offset-3"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => {
            setVisited(true);
            toggle();
          }}
        >
          {chevron && (
            <ChevronRight
              size={16}
              aria-hidden="true"
              className="ui-chevron flex-none text-muted"
            />
          )}
          {summary}
        </button>
        {actions}
      </div>
      <Collapse id={id} open={open}>
        {(visited || open) && children}
      </Collapse>
    </>
  );
}
