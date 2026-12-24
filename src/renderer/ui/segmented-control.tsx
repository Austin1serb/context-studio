import { RadioGroup } from "./radio-group";

export function SegmentedControl<T extends string>(props: {
  label: string;
  options: Record<T, string>;
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <RadioGroup
      {...props}
      className="ui-segments flex-none rounded-control bg-surface p-1 text-muted"
      optionClassName="text-button-14 rounded-sm has-checked:bg-hover"
    />
  );
}
