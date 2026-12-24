import { type Theme, ThemeSwitcher } from "../ui/theme-switcher";
import { SettingsRow } from "./settings-row";

const labels = { system: "System default", light: "Light", dark: "Dark" };

export function Appearance({
  theme,
  setTheme,
}: {
  theme: Theme;
  setTheme: (theme: Theme) => void;
}) {
  return (
    <SettingsRow standalone title="Appearance" description={labels[theme]}>
      <ThemeSwitcher value={theme} onChange={setTheme} />
    </SettingsRow>
  );
}
