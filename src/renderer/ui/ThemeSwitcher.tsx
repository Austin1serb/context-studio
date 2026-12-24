import { DeviceAlternate, Moon, Sun } from "@nebutra/icons";
import { useId } from "react";

const themes = { system: DeviceAlternate, light: Sun, dark: Moon };
export type Theme = keyof typeof themes;

export function ThemeSwitcher({
  value,
  onChange,
}: {
  value: Theme;
  onChange: (theme: Theme) => void;
}) {
  const name = useId();
  return (
    <fieldset className="ui-choice ui-theme-switcher rounded-full p-0" aria-label="Appearance">
      {(Object.keys(themes) as Theme[]).map((theme) => {
        const Icon = themes[theme];
        const label = theme[0].toUpperCase() + theme.slice(1);
        return (
          <label key={theme} title={label} className="size-(--ds-size-small) rounded-full">
            <input
              type="radio"
              name={name}
              value={theme}
              aria-label={label}
              checked={value === theme}
              onChange={() => onChange(theme)}
            />
            <Icon size={16} aria-hidden="true" />
          </label>
        );
      })}
    </fieldset>
  );
}
