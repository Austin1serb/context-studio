import { Window } from "@nebutra/icons";
import { useState } from "react";
import { ThreadLine } from "../sidebar/thread-line";
import {
  Button,
  Collapse,
  Disclosure,
  Modal,
  ModalBody,
  ModalHeading,
  Spinner,
} from "../ui/controls";
import { useToast } from "../ui/toast";
import { ExampleRow, Specimen } from "./specimen";

function Motion({ name, label }: { name: string; label?: string }) {
  const value = getComputedStyle(document.documentElement).getPropertyValue(`--motion-${name}`);
  return (
    <code className="text-label-13-mono wrap-anywhere text-muted">
      {label && `${label} · `}
      {value}
    </code>
  );
}

export function Transitions({ open }: { open: () => void }) {
  const [expanded, setExpanded] = useState<string | null>(null);
  const [drawer, setDrawer] = useState(false);
  const [active, setActive] = useState(false);
  const toast = useToast();
  return (
    <>
      <Specimen name="Thread actions">
        <div className="thread-row material-small w-full max-w-(--sidebar-width) has-aria-pressed:bg-selected">
          <ThreadLine
            title="Example conversation"
            status={<Spinner label="Running" />}
            aria-pressed={active}
            onClick={() => setActive(!active)}
            info={open}
          />
          <Collapse open={active}>
            <p className="text-label-13 px-2.5 pt-1 pb-2.5 wrap-anywhere text-muted">2 subagents</p>
          </Collapse>
        </div>
        <p className="text-[13px] wrap-anywhere text-muted">
          Hover or focus the row to reveal its info button. Click the row to show or hide the
          subagent count.
        </p>
        <Motion name="spin" label="Spinner" />
        <Motion name="control" label="Crossfade" />
        <Motion name="collapse" label="Reveal" />
      </Specimen>
      <Specimen name="Collapse">
        <div className="material-small ui-list w-full max-w-105">
          {[
            ["Toggle details", "Height and chevron rotation change together."],
            ["Keyboard controls", "Press Enter or Space to expand or collapse a row."],
          ].map(([title, detail]) => (
            <div key={title}>
              <Disclosure
                open={expanded === title}
                toggle={() => setExpanded(expanded === title ? null : title)}
                summary={<span>{title}</span>}
              >
                <p className="px-4 pb-4 text-[13px] wrap-anywhere text-muted">{detail}</p>
              </Disclosure>
            </div>
          ))}
        </div>
        <Motion name="collapse" />
      </Specimen>
      <Specimen name="Modal">
        <ExampleRow>
          <Button onClick={open}>
            <Window />
            Open dialog
          </Button>
        </ExampleRow>
        <Motion name="modal" />
      </Specimen>
      <Specimen name="Drawer">
        <ExampleRow>
          <Button onClick={() => setDrawer(true)}>Open drawer</Button>
        </ExampleRow>
        <Motion name="drawer" label="Panel" />
        <Motion name="scrim" label="Backdrop" />
      </Specimen>
      <Specimen name="Toast">
        <ExampleRow>
          <Button onClick={() => toast("Changes saved", { variant: "success" })}>Show toast</Button>
        </ExampleRow>
        <Motion name="toast" />
      </Specimen>
      <p className="text-copy-13 wrap-anywhere text-muted">
        These examples follow your system’s reduced motion setting.
      </p>
      {drawer && (
        <Modal
          className="drawer pg-drawer"
          headingId="pg-drawer-title"
          close={() => setDrawer(false)}
        >
          {(dismiss) => (
            <ModalBody>
              <ModalHeading closeLabel="Close drawer" dismiss={dismiss}>
                <h2 id="pg-drawer-title" className="text-heading-16">
                  Drawer
                </h2>
              </ModalHeading>
              <p className="text-[13px] wrap-anywhere text-muted">Press Escape to close.</p>
            </ModalBody>
          )}
        </Modal>
      )}
    </>
  );
}
