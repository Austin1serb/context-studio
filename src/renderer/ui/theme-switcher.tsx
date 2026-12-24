import { DeviceAlternate, Moon, Sun } from "@nebutra/icons";
import { RadioGroup } from "./radio-group";

const themes = {
  system: { label: "System", icon: <DeviceAlternate size={16} aria-hidden="true" /> },
  light: { label: "Light", icon: <Sun size={16} aria-hidden="true" /> },
  dark: { label: "Dark", icon: <Moon size={16} aria-hidden="true" /> },
};
export type Theme = keyof typeof themes;

export function ThemeSwitcher({
  value,
  onChange,
}: {
  value: Theme;
  onChange: (theme: Theme) => void;
}) {
  return (
    <RadioGroup
      label="Appearance"
      options={themes}
      value={value}
      onChange={onChange}
      className="ui-theme-switcher rounded-full p-0"
      optionClassName="size-(--ds-size-small) rounded-full"
    />
  );
}
