import { useEffect, useState } from "react";
import { useMedia } from "./use-media";

export function useNavigation(save: () => void) {
  const narrow = useMedia("(max-width: 820px)");
  const wide = useMedia("(min-width: 1120px)");
  const [hidden, setHidden] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [panel, setPanel] = useState<"settings" | "playground" | null>(null);
  const close = () => setPanel(null);
  useEffect(() => {
    if (!narrow) setDrawer(false);
  }, [narrow]);
  function search() {
    if (narrow) setDrawer(true);
    else setHidden(false);
    requestAnimationFrame(() => document.querySelector<HTMLInputElement>("#searchInput")?.select());
  }
  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (!(event.metaKey || event.ctrlKey) || document.querySelector("dialog[open]")) return;
      switch (event.key.toLowerCase()) {
        case "k":
          event.preventDefault();
          search();
          break;
        case "s":
          event.preventDefault();
          save();
          break;
        case ",":
          event.preventDefault();
          setPanel("settings");
          break;
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  });
  function toggleThreads() {
    if (narrow) setDrawer(true);
    else setHidden(!hidden);
  }
  return {
    narrow,
    wide,
    hidden,
    drawer,
    closeDrawer: () => setDrawer(false),
    toggleThreads,
    search,
    panel,
    setPanel,
    close,
  };
}
