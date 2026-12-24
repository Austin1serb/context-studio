import { useLayoutEffect, useState } from "react";
import type { Theme } from "../ui/theme-switcher";
import { useMedia } from "./use-media";

const themeKey = "studio.appearance";

function initialTheme(): Theme {
  const saved = localStorage.getItem(themeKey);
  return saved === "light" || saved === "dark" ? saved : "system";
}

export function useAppearance() {
  const [theme, updateTheme] = useState(initialTheme);
  function setTheme(next: Theme) {
    updateTheme(next);
    localStorage.setItem(themeKey, next);
  }
  const dark = useMedia("(prefers-color-scheme: dark)");
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme === "system" ? (dark ? "dark" : "light") : theme;
  }, [dark, theme]);
  return { theme, setTheme };
}
