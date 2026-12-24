import { Archive, Cross, LockClosed, Window } from "@nebutra/icons";
import { type KeyboardEvent, type ReactNode, useState } from "react";
import { ThreadLine } from "../components/Sidebar";
import { StudioMark } from "../components/Welcome";
import {
  Badge,
  Button,
  Checkbox,
  Collapse,
  Disclosure,
  IconButton,
  Input,
  Modal,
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
const tones = ["gray", "blue", "green", "amber", "red"] as const;
const statuses = ["Draft", "Running", "Validated", "Changed", "Blocked"];
const materials = ["base", "small", "medium", "large", "tooltip", "menu", "modal", "fullscreen"];
const typeScale = {
  heading: [72, 64, 56, 48, 40, 32, 24, 20, 16, 14],
  button: [16, 14, 12],
  label: [20, 18, 16, 14, 13, 12],
  copy: [24, 20, 18, 16, 14, 13],
};
const mono = ["label-14-mono", "label-13-mono", "label-12-mono", "copy-13-mono"];
const semantics = [
  "surface",
  "canvas",
  "fg",
  "muted",
  "border",
  "shell-border",
  "divider",
  "hover",
  "selected",
  "accent",
  "success",
  "warning",
  "danger",
];
const shades = Array.from({ length: 10 }, (_, i) => (i + 1) * 100);

function Specimen({ name, children }: { name: string; children: ReactNode }) {
  return (
    <section className="pg-specimen">
      <h2 className="text-heading-14">{name}</h2>
      <div className="pg-examples">{children}</div>
    </section>
  );
}

interface Appearance {
  theme: Theme;
  setTheme: (value: Theme) => void;
}
function Controls({ open }: { open: () => void }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const toast = useToast();

  const [clicked, setClicked] = useState("");
  return (
    <>
      <Specimen name="Buttons">
        <div className="pg-line">
          {variants.map((variant) => (
            <Button key={variant} variant={variant} onClick={() => setClicked(variant)}>
              {variant}
            </Button>
          ))}
          <Button disabled>Disabled</Button>
        </div>
        <div className="pg-line">
          {sizes.map((size) => (
            <Button size={size} key={size} onClick={() => setClicked(size)}>
              {size}
            </Button>
          ))}
          <output className="text-label-13">{clicked && `Pressed “${clicked}”`}</output>
        </div>
      </Specimen>
      <Specimen name="Icon sizes">
        <div className="pg-line">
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
          <span className="text-label-13">16px</span>
        </div>
        <p className="text-copy-13">
          Badges use 12px. Text buttons and compact actions use 14px. Standard icon buttons use
          16px.
        </p>
      </Specimen>
      <Specimen name="Fields">
        <div className="pg-fields">
          {sizes.map((size) => (
            <Input
              key={size}
              controlSize={size}
              aria-label={`${size} input`}
              placeholder={`${size[0].toUpperCase()}${size.slice(1)} input`}
            />
          ))}
        </div>
        <div className="pg-fields">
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
        <div className="pg-line pg-checks">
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
        <div className="pg-line">
          <SegmentedControl
            label="Filter by type"
            options={{ all: "All", message: "Messages", output: "Tool outputs" }}
            value={filter}
            onChange={setFilter}
          />
        </div>
      </Specimen>
      <Specimen name="Status">
        <div className="pg-line">
          <Spinner />
          {tones.map((tone, i) => (
            <Badge tone={tone} key={tone}>
              <StatusDot tone={tone} />
              {statuses[i]}
            </Badge>
          ))}
        </div>
        <div className="pg-line">
          <Badge size="small">17</Badge>
          <Badge size="small" tone="amber">
            <LockClosed /> Shared · Locked
          </Badge>
        </div>
      </Specimen>
      <Specimen name="Toasts">
        <div className="pg-line">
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
        </div>
      </Specimen>
      <Specimen name="Usage meter">
        <div className="pg-line">
          <UsageMeter percent={76.4} />
          76.4%
        </div>
      </Specimen>
      <Specimen name="Dialog">
        <div className="pg-line">
          <Button onClick={open}>
            <Window /> Open dialog
          </Button>
        </div>
      </Specimen>
    </>
  );
}

function Typography() {
  const samples = Object.entries(typeScale).flatMap(([kind, sizes]) =>
    sizes.map((size) => `${kind}-${size}`),
  );
  return (
    <dl className="pg-type">
      {[...samples, ...mono].map((name) => (
        <div key={name}>
          <dt className="text-label-12-mono">text-{name}</dt>
          <dd className={`text-${name}`}>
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

function Swatch({ token }: { token: string }) {
  return (
    <span
      className="pg-swatch"
      title={`--${token}`}
      style={{ backgroundColor: `var(--${token})` }}
    />
  );
}

function Colors() {
  return (
    <>
      <h2 className="text-heading-16">Semantic colors</h2>
      <ul className="pg-semantic">
        {semantics.map((token) => (
          <li key={token}>
            <Swatch token={token} />
            <code className="text-label-12-mono">--{token}</code>
          </li>
        ))}
      </ul>
      <h2 className="text-heading-16">Color scales</h2>
      <div className="pg-swatches">
        <table aria-label="Geist color scales">
          <thead>
            <tr>
              <th>Color</th>
              {shades.map((shade) => (
                <th key={shade}>{shade}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[...tones, "gray-alpha"].map((name) => (
              <tr key={name}>
                <th scope="row">{name}</th>
                {shades.map((shade) => (
                  <td key={shade}>
                    <Swatch token={`ds-${name}-${shade}`} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function Materials() {
  return (
    <ul className="pg-materials">
      {materials.map((name) => (
        <li key={name} className={`material-${name}`}>
          <strong className="text-heading-16">{name}</strong>
          <code className="text-label-12-mono">material-{name}</code>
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
        <div className="thread-row pg-thread material-small">
          <ThreadLine
            title="Example conversation"
            status={<Spinner label="Running" />}
            aria-pressed={active}
            onClick={() => setActive(!active)}
            info={open}
          />
          <Collapse open={active}>
            <p className="text-label-12">2 subagents</p>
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
        <div className="material-small ui-list pg-disclosure">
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
                <p>{detail}</p>
              </Disclosure>
            </div>
          ))}
        </div>
        <code>{motion("collapse")}</code>
      </Specimen>
      <Specimen name="Modal">
        <div className="pg-line">
          <Button onClick={open}>
            <Window />
            Open dialog
          </Button>
        </div>
        <code>{motion("modal")}</code>
      </Specimen>
      <Specimen name="Drawer">
        <div className="pg-line">
          <Button onClick={() => setDrawer(true)}>Open drawer</Button>
        </div>
        <code>Panel · {motion("drawer")}</code>
        <code>Backdrop · {motion("scrim")}</code>
      </Specimen>
      <Specimen name="Toast">
        <div className="pg-line">
          <Button onClick={() => toast("Changes saved", { variant: "success" })}>Show toast</Button>
        </div>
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
            <div className="modal-body">
              <div className="detail-heading">
                <h2 id="pg-drawer-title" className="text-heading-16">
                  Drawer
                </h2>
                <IconButton label="Close drawer" onClick={dismiss}>
                  <Cross />
                </IconButton>
              </div>
              <p>Press Escape to close.</p>
            </div>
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
            <header className="pg-header">
              <div className="pg-wrap pg-top">
                <StudioMark />
                <h1 className="text-button-14" id="pg-title">
                  Design system
                </h1>
                <ThemeSwitcher value={theme} onChange={setTheme} />
                <IconButton label="Close design system" onClick={dismiss}>
                  <Cross />
                </IconButton>
              </div>
              <div className="pg-wrap pg-tabs" role="tablist" aria-label="Design system examples">
                {tabs.map((name) => (
                  <button
                    key={name}
                    type="button"
                    role="tab"
                    className="text-button-14"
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
                className="pg-wrap pg-view"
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
              <div className="modal-body">
                <h2 id="pg-sample-heading" className="text-heading-20">
                  Dialog preview
                </h2>
                <p>Use Tab to move between actions or Escape to close.</p>
              </div>
              <div className="modal-actions">
                <Button onClick={dismiss}>Cancel</Button>
                <Button variant="primary" onClick={dismiss}>
                  Done
                </Button>
              </div>
            </>
          )}
        </Modal>
      )}
    </>
  );
}
