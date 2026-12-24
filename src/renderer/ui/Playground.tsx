import { Archive, Cross, LockClosed, Window } from "@nebutra/icons";
import { type KeyboardEvent, type ReactNode, useState } from "react";
import { ThreadLine } from "../components/Sidebar";
import { StudioMark } from "../components/Welcome";
import { EntrySummary } from "../editor/Editor";
import { Colors } from "./Colors";
import {
  Badge,
  Button,
  Checkbox,
  Collapse,
  Disclosure,
  IconButton,
  Input,
  Modal,
  ModalActions,
  ModalBody,
  ModalHeading,
  SearchInput,
  SegmentedControl,
  Select,
  Spinner,
  StatusDot,
  UsageMeter,
} from "./controls";
import { IconGallery } from "./IconGallery";
import { type Theme, ThemeSwitcher } from "./ThemeSwitcher";
import { useToast } from "./Toast";
import "./playground.css";

const tabs = ["Controls", "Typography", "Icons", "Colors", "Materials", "Transitions"] as const;
type Tab = (typeof tabs)[number];
const sizes = ["small", "medium", "large"] as const;
const variants = ["primary", "secondary", "tertiary", "danger"] as const;
const statuses = [
  ["gray", "Draft"],
  ["blue", "Running"],
  ["green", "Validated"],
  ["amber", "Changed"],
  ["red", "Blocked"],
] as const;
const materials = ["base", "small", "medium", "large", "tooltip", "menu", "modal", "fullscreen"];
const typeScale = {
  heading: [72, 64, 56, 48, 40, 32, 24, 20, 16, 14],
  button: [16, 14, 12],
  label: [20, 18, 16, 14, 13, 12],
  copy: [24, 20, 18, 16, 14, 13],
};
const mono = ["label-14-mono", "label-13-mono", "label-12-mono", "copy-13-mono"];
function Specimen({ name, children }: { name: string; children: ReactNode }) {
  return (
    <section className="pg-specimen py-7 first:pt-0">
      <h2 className="text-heading-14 py-1.5">{name}</h2>
      <div className="grid grid-cols-1 gap-4">{children}</div>
    </section>
  );
}

function ExampleRow({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-3 [&_.ui-button]:capitalize">{children}</div>
  );
}

interface Appearance {
  theme: Theme;
  setTheme: (value: Theme) => void;
}
const sampleEntries = [
  { role: "user", kind: "message", tokens: 6, text: "Check the release notes." },
  { role: "reasoning", kind: "reasoning", tokens: 8, text: "Checking the list of changes." },
  { role: "tool", kind: "tool-output", toolActivity: "read", tokens: 5, text: "Read CHANGELOG.md" },
  { role: "assistant", kind: "message", tokens: 7, text: "The notes are up to date." },
  {
    role: "summary",
    kind: "compaction-summary",
    tokens: 8,
    text: "The release notes were reviewed.",
  },
];

function EntryExamples() {
  const [active, setActive] = useState<string>();
  return (
    <div className="material-small ui-list">
      {sampleEntries.map((entry) => (
        <article className="entry-card" data-kind={entry.kind} key={entry.role}>
          <Disclosure
            chevron={false}
            open={entry.role === active}
            toggle={() => setActive(active === entry.role ? undefined : entry.role)}
            summary={
              <EntrySummary entry={entry} tokens={entry.tokens} changed={entry.role === "user"} />
            }
          >
            <div className="locked-text">{entry.text}</div>
          </Disclosure>
        </article>
      ))}
    </div>
  );
}

function Controls({ open }: { open: () => void }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const toast = useToast();

  const [clicked, setClicked] = useState("");
  return (
    <>
      <Specimen name="Buttons">
        <ExampleRow>
          {variants.map((variant) => (
            <Button key={variant} variant={variant} onClick={() => setClicked(variant)}>
              {variant}
            </Button>
          ))}
          <Button disabled>Disabled</Button>
        </ExampleRow>
        <ExampleRow>
          {sizes.map((size) => (
            <Button size={size} key={size} onClick={() => setClicked(size)}>
              {size}
            </Button>
          ))}
          <output className="text-label-13 text-muted">{clicked && `Pressed “${clicked}”`}</output>
        </ExampleRow>
      </Specimen>
      <Specimen name="Icon sizes">
        <ExampleRow>
          <Badge>
            <LockClosed />
            12px
          </Badge>
          <Button size="small" onClick={open}>
            <Archive />
            14px
          </Button>
          <IconButton label="Open example dialog" onClick={open}>
            <Window />
          </IconButton>
          <IconButton label="Read-only" disabled>
            <LockClosed />
          </IconButton>
          <span className="text-label-13">16px</span>
        </ExampleRow>
        <p className="text-copy-13">
          Badges use 12px. Text buttons and compact actions use 14px. Standard icon buttons use
          16px.
        </p>
      </Specimen>
      <Specimen name="Fields">
        <div className="pg-fields grid items-center gap-3">
          {sizes.map((size) => (
            <Input
              key={size}
              controlSize={size}
              aria-label={`${size} input`}
              placeholder={`${size[0].toUpperCase()}${size.slice(1)} input`}
            />
          ))}
        </div>
        <div className="pg-fields grid items-center gap-3">
          <SearchInput
            aria-label="Search example"
            placeholder="Search…"
            value={query}
            onChange={setQuery}
            shortcut="⌘ K"
          />
          <Select aria-label="Entry type">
            <option>All entries</option>
            <option>Messages</option>
            <option>Tool outputs</option>
          </Select>
          <Input aria-label="Disabled input" value="Disabled" disabled />
        </div>
        <div className="flex flex-wrap items-center gap-6">
          <Checkbox defaultChecked>Selected</Checkbox>
          <Checkbox>Unselected</Checkbox>
          <Checkbox disabled>Disabled</Checkbox>
        </div>
        <textarea
          className="ui-field"
          rows={3}
          placeholder="Write a message"
          aria-label="Message example"
        />
      </Specimen>
      <Specimen name="Segmented control">
        <ExampleRow>
          <SegmentedControl
            label="Filter by type"
            options={{ all: "All", message: "Messages", output: "Tool outputs" }}
            value={filter}
            onChange={setFilter}
          />
        </ExampleRow>
      </Specimen>
      <Specimen name="Status">
        <ExampleRow>
          <Spinner />
          {statuses.map(([tone, label]) => (
            <Badge tone={tone} key={tone}>
              <StatusDot tone={tone} />
              {label}
            </Badge>
          ))}
        </ExampleRow>
        <ExampleRow>
          <Badge size="small">17</Badge>
          <Badge size="small" tone="amber">
            <LockClosed /> Shared · Locked
          </Badge>
        </ExampleRow>
      </Specimen>
      <Specimen name="Entry rows">
        <EntryExamples />
      </Specimen>
      <Specimen name="Toasts">
        <ExampleRow>
          <Button onClick={() => toast("Thread ID copied")}>Default</Button>
          <Button onClick={() => toast("Changes saved", { variant: "success" })}>Success</Button>
          <Button onClick={() => toast("Only local entries are shown", { variant: "warning" })}>
            Warning
          </Button>
          <Button onClick={() => toast("Couldn’t load backups. Try again.", { variant: "error" })}>
            Error
          </Button>
          <Button
            onClick={() => {
              toast("Entry deleted", {
                duration: 7500,
                action: { label: "Undo", onClick: () => toast("Entry restored") },
              });
            }}
          >
            Action
          </Button>
        </ExampleRow>
      </Specimen>
      <Specimen name="Usage meter">
        <ExampleRow>
          <UsageMeter percent={76.4} />
          76.4%
        </ExampleRow>
      </Specimen>
      <Specimen name="Dialog">
        <ExampleRow>
          <Button onClick={open}>
            <Window /> Open dialog
          </Button>
        </ExampleRow>
      </Specimen>
    </>
  );
}

function Typography() {
  const samples = Object.entries(typeScale).flatMap(([kind, sizes]) =>
    sizes.map((size) => `${kind}-${size}`),
  );
  return (
    <dl>
      {[...samples, ...mono].map((name) => (
        <div key={name} className="pg-specimen items-center py-4">
          <dt className="text-label-12-mono text-muted">text-{name}</dt>
          <dd className={`text-${name} overflow-x-auto whitespace-nowrap`}>
            {name.endsWith("mono")
              ? "session.jsonl · 12,560 tokens"
              : name.startsWith("button")
                ? "Save changes"
                : name.startsWith("heading")
                  ? "Context Studio"
                  : "The thread is ready to edit."}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function Materials() {
  return (
    <ul className="pg-tiles grid list-none gap-8">
      {materials.map((name) => (
        <li
          key={name}
          className={`material-${name} grid min-h-36 content-center justify-items-center gap-2`}
        >
          <strong className="text-heading-16 capitalize">{name}</strong>
          <code className="text-label-12-mono text-muted">material-{name}</code>
        </li>
      ))}
    </ul>
  );
}

function Transitions({ open }: { open: () => void }) {
  const [expanded, setExpanded] = useState<string | null>(null);
  const [drawer, setDrawer] = useState(false);
  const [active, setActive] = useState(false);
  const toast = useToast();
  const motion = (name: string) =>
    getComputedStyle(document.documentElement).getPropertyValue(`--motion-${name}`);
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
            <p className="text-label-12 px-2.5 pt-1 pb-2.5">2 subagents</p>
          </Collapse>
        </div>
        <p>
          Hover or focus the row to reveal its info button. Click the row to show or hide the
          subagent count.
        </p>
        <code>Spinner · {motion("spin")}</code>
        <code>Crossfade · {motion("control")}</code>
        <code>Reveal · {motion("collapse")}</code>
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
                <p className="px-4 pb-4">{detail}</p>
              </Disclosure>
            </div>
          ))}
        </div>
        <code>{motion("collapse")}</code>
      </Specimen>
      <Specimen name="Modal">
        <ExampleRow>
          <Button onClick={open}>
            <Window />
            Open dialog
          </Button>
        </ExampleRow>
        <code>{motion("modal")}</code>
      </Specimen>
      <Specimen name="Drawer">
        <ExampleRow>
          <Button onClick={() => setDrawer(true)}>Open drawer</Button>
        </ExampleRow>
        <code>Panel · {motion("drawer")}</code>
        <code>Backdrop · {motion("scrim")}</code>
      </Specimen>
      <Specimen name="Toast">
        <ExampleRow>
          <Button onClick={() => toast("Changes saved", { variant: "success" })}>Show toast</Button>
        </ExampleRow>
        <code>{motion("toast")}</code>
      </Specimen>
      <p className="text-copy-13">These examples follow your system’s reduced motion setting.</p>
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
              <p>Press Escape to close.</p>
            </ModalBody>
          )}
        </Modal>
      )}
    </>
  );
}
interface PlaygroundProps extends Appearance {
  close: () => void;
}

export function Playground({ close, theme, setTheme }: PlaygroundProps) {
  const [tab, setTab] = useState<Tab>("Controls");
  const [example, setExample] = useState(false);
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
      <Modal className="playground" headingId="pg-title" close={close}>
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
                {name === "Controls" && <Controls open={() => setExample(true)} />}
                {name === "Typography" && <Typography />}
                {name === "Icons" && <IconGallery active={tab === name} />}
                {name === "Colors" && <Colors />}
                {name === "Materials" && <Materials />}
                {name === "Transitions" && <Transitions open={() => setExample(true)} />}
              </div>
            ))}
          </>
        )}
      </Modal>
      {example && (
        <Modal headingId="pg-sample-heading" close={() => setExample(false)}>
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
      )}
    </>
  );
}
