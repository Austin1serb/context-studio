import { SearchInput, SegmentedControl } from "../ui/controls";

export const entryFilters = {
  all: "All",
  message: "Messages",
  "tool-output": "Tools",
  editable: "Editable",
};

export interface EntryFilter {
  filter: keyof typeof entryFilters;
  query: string;
}

export function EditorToolbar({
  value,
  onChange,
}: {
  value: EntryFilter;
  onChange: (next: EntryFilter) => void;
}) {
  return (
    <div className="toolbar mx-auto flex w-full flex-none items-center gap-2 pb-px">
      <SearchInput
        id="entrySearch"
        aria-label="Search context"
        placeholder="Search context"
        value={value.query}
        onChange={(query) => onChange({ ...value, query })}
      />
      <SegmentedControl
        label="Entry type"
        options={entryFilters}
        value={value.filter}
        onChange={(filter) => onChange({ ...value, filter })}
      />
    </div>
  );
}
