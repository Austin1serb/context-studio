import { Cross } from "@nebutra/icons";
import { type KeyboardEvent, useState } from "react";
import { StudioMark } from "../shell/studio-mark";
import { Button, IconButton, Modal, ModalActions, ModalBody } from "../ui/controls";
import { type Theme, ThemeSwitcher } from "../ui/theme-switcher";
import { Colors } from "./colors";
import { Controls } from "./controls";
import { IconGallery } from "./icons";
import { Materials } from "./materials";
import { Transitions } from "./transitions";
import { Typography } from "./typography";
import "./playground.css";

const tabs = ["Controls", "Typography", "Icons", "Colors", "Materials", "Transitions"] as const;
type Tab = (typeof tabs)[number];

interface PlaygroundProps {
  theme: Theme;
  setTheme: (value: Theme) => void;
  close: () => void;
}

function ExampleDialog({ close }: { close: () => void }) {
  return (
    <Modal headingId="pg-sample-heading" close={close}>
      {(dismiss) => (
        <>
          <ModalBody>
            <h2 id="pg-sample-heading" className="text-heading-20">
              Dialog preview
            </h2>
            <p>Use Tab to move between actions or Escape to close.</p>
          </ModalBody>
          <ModalActions>
            <Button onClick={dismiss}>Cancel</Button>
            <Button variant="primary" onClick={dismiss}>
              Done
            </Button>
          </ModalActions>
        </>
      )}
    </Modal>
  );
}

export function Playground({ close, theme, setTheme }: PlaygroundProps) {
  const [tab, setTab] = useState<Tab>("Controls");
  const [example, setExample] = useState(false);
  const openExample = () => setExample(true);
  const panels = {
    Controls: <Controls open={openExample} />,
    Typography: <Typography />,
    Icons: <IconGallery active={tab === "Icons"} />,
    Colors: <Colors />,
    Materials: <Materials />,
    Transitions: <Transitions open={openExample} />,
  };

  function activate(next: Tab) {
    setTab(next);
    document.getElementById("pg-title")?.closest("dialog")?.scrollTo({ top: 0 });
  }
  function switchTab(event: KeyboardEvent<HTMLButtonElement>) {
    const index = tabs.indexOf(tab);
    const targets: Record<string, number> = {
      ArrowRight: (index + 1) % tabs.length,
      ArrowLeft: (index + tabs.length - 1) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
    };
    const next = tabs[targets[event.key]];
    if (!next) return;
    event.preventDefault();
    activate(next);
    document.getElementById(`pg-${next}`)?.focus();
  }
  return (
    <>
      <Modal fullscreen className="playground" headingId="pg-title" close={close}>
        {(dismiss) => (
          <>
            <header className="pg-header sticky top-0 z-1 bg-canvas">
              <div className="pg-wrap flex h-(--bar-height) items-center gap-2">
                <StudioMark />
                <h1 className="text-button-14 flex-1" id="pg-title">
                  Design system
                </h1>
                <ThemeSwitcher value={theme} onChange={setTheme} />
                <IconButton label="Close design system" onClick={dismiss}>
                  <Cross />
                </IconButton>
              </div>
              <div
                className="pg-wrap pg-tabs flex items-center overflow-x-auto"
                role="tablist"
                aria-label="Design system examples"
              >
                {tabs.map((name) => (
                  <button
                    key={name}
                    type="button"
                    role="tab"
                    className="text-label-14 h-(--pg-tab-height) focus-visible:-outline-offset-2"
                    id={`pg-${name}`}
                    aria-selected={name === tab}
                    tabIndex={name === tab ? 0 : -1}
                    aria-controls={`pg-view-${name}`}
                    onKeyDown={switchTab}
                    onClick={() => activate(name)}
                  >
                    {name}
                  </button>
                ))}
              </div>
            </header>
            {tabs.map((name) => (
              <div
                key={name}
                className="pg-wrap pg-view scroll-mt-(--pg-header-height) pb-16 focus-visible:-outline-offset-4"
                id={`pg-view-${name}`}
                role="tabpanel"
                tabIndex={name === "Controls" || name === "Icons" ? -1 : 0}
                aria-labelledby={`pg-${name}`}
                hidden={tab !== name}
              >
                {panels[name]}
              </div>
            ))}
          </>
        )}
      </Modal>
      {example && <ExampleDialog close={() => setExample(false)} />}
    </>
  );
}
