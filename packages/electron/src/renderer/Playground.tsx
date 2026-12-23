import { Cross, Layers, Moon, Sun, Window } from "@nebutra/icons";
import { type KeyboardEvent, type ReactNode, useState } from "react";
import {
  Badge,
  Button,
  Checkbox,
  IconButton,
  Input,
  Modal,
  SearchInput,
  Select,
  StatusDot,
} from "./ui/controls";
import "./playground.css";

const tabs = ["Controls", "Typography", "Colors", "Materials"] as const;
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

function Controls({ open }: { open: () => void }) {
  const [query, setQuery] = useState("");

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
            controlSize="medium"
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
      </Specimen>
      <Specimen name="Status">
        <div className="pg-line">
          {tones.map((tone, i) => (
            <Badge tone={tone} key={tone}>
              <StatusDot tone={tone} />
              {statuses[i]}
            </Badge>
          ))}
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

interface PlaygroundProps {
  dark: boolean;
  toggle: () => void;
  close: () => void;
}

export function Playground({ dark, toggle, close }: PlaygroundProps) {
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
        <header className="pg-header">
          <div className="pg-wrap pg-top">
            <Layers size={18} />
            <h1 className="text-heading-16" id="pg-title">
              Design system
            </h1>
            <IconButton label={`Switch to ${dark ? "light" : "dark"} theme`} onClick={toggle}>
              {dark ? <Sun /> : <Moon />}
            </IconButton>
            <IconButton label="Close design system" onClick={close}>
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
            tabIndex={name === "Controls" ? -1 : 0}
            aria-labelledby={`pg-${name}`}
            hidden={tab !== name}
          >
            {name === "Controls" && <Controls open={() => setExample(true)} />}
            {name === "Typography" && <Typography />}
            {name === "Colors" && <Colors />}
            {name === "Materials" && <Materials />}
          </div>
        ))}
      </Modal>
      {example && (
        <Modal headingId="pg-sample-heading" close={() => setExample(false)}>
          <div className="modal-body">
            <h2 id="pg-sample-heading" className="text-heading-20">
              Dialog preview
            </h2>
            <p>Use Tab to move between actions or Escape to close.</p>
          </div>
          <div className="modal-actions">
            <Button onClick={() => setExample(false)}>Cancel</Button>
            <Button variant="primary" onClick={() => setExample(false)}>
              Done
            </Button>
          </div>
        </Modal>
      )}
    </>
  );
}
