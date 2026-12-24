import { Archive, LockClosed, Window } from "@nebutra/icons";
import { useState } from "react";
import { type EntryFilter, entryFilters } from "../editor/editor-toolbar";
import { ReadOnlyLock } from "../editor/entry-card";
import { EntrySummary } from "../editor/entry-summary";
import {
  Badge,
  Button,
  Checkbox,
  Disclosure,
  IconButton,
  Input,
  SearchInput,
  SegmentedControl,
  Select,
  Spinner,
  StatusDot,
  UsageMeter,
} from "../ui/controls";
import { useToast } from "../ui/toast";
import { ExampleRow, Specimen } from "./specimen";

const sizes = ["small", "medium", "large"] as const;
const variants = ["primary", "secondary", "tertiary", "danger"] as const;
const statuses = [
  ["gray", "Draft"],
  ["blue", "Running"],
  ["green", "Validated"],
  ["amber", "Changed"],
  ["red", "Blocked"],
] as const;

const sampleEntries = [
  {
    role: "user",
    kind: "message",
    editable: true,
    deletable: true,
    imageCount: 2,
    tokens: 348,
    text: "Check the release notes against these screenshots.",
  },
  {
    role: "reasoning",
    kind: "reasoning",
    editable: false,
    deletable: true,
    hasEncryptedContent: true,
    tokens: 1240,
    text: "Checking the list of changes.",
  },
  {
    role: "tool",
    kind: "tool-activity",
    toolActivity: "generate_image",
    editable: false,
    deletable: false,
    imageCount: 1,
    hasEncryptedContent: true,
    tokens: 1844,
    text: "Generated a release illustration.",
  },
  {
    role: "assistant",
    kind: "message",
    editable: true,
    deletable: true,
    tokens: 7,
    text: "The notes are up to date.",
  },
  {
    role: "summary",
    kind: "compaction-summary",
    editable: false,
    deletable: false,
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
            actions={
              <div className="mr-2 w-(--ds-size-small) flex-none">
                {!entry.editable && !entry.deletable && <ReadOnlyLock />}
              </div>
            }
          >
            {entry.editable ? (
              <textarea
                className="ui-field"
                aria-label={`Edit ${entry.role} example`}
                defaultValue={entry.text}
              />
            ) : (
              <div className="locked-text">{entry.text}</div>
            )}
          </Disclosure>
        </article>
      ))}
    </div>
  );
}

function ButtonExamples() {
  const [clicked, setClicked] = useState("");
  return (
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
  );
}

function FieldExamples() {
  const [query, setQuery] = useState("");
  return (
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
          {Object.values(entryFilters).map((label) => (
            <option key={label}>{label}</option>
          ))}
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
  );
}

function ToastExamples() {
  const toast = useToast();
  return (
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
  );
}

export function Controls({ open }: { open: () => void }) {
  const [filter, setFilter] = useState<EntryFilter["filter"]>("all");
  return (
    <>
      <ButtonExamples />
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
          <ReadOnlyLock />
          <span className="text-label-13">14px</span>
          <IconButton size="medium" label="Open example dialog" onClick={open}>
            <Window />
          </IconButton>
          <span className="text-label-13">16px</span>
        </ExampleRow>
        <p className="text-copy-13">
          Badges use 12px. Text buttons and small icon buttons use 14px. Medium and large icon
          buttons use 16px.
        </p>
      </Specimen>
      <FieldExamples />
      <Specimen name="Segmented control">
        <ExampleRow>
          <SegmentedControl
            label="Filter by type"
            options={entryFilters}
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
      <ToastExamples />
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
