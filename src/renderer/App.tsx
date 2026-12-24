import {
  BookOpen,
  Cross,
  FloppyDisk,
  RefreshClockwise,
  SettingsGear,
  SidebarLeft,
} from "@nebutra/icons";
import { lazy, Suspense, useEffect, useLayoutEffect, useState } from "react";
import { ConfirmationDialog, Settings } from "./components/Details";
import { Sidebar } from "./components/Sidebar";
import { StudioMark, Welcome } from "./components/Welcome";
import { ContextUsage, Editor } from "./editor/Editor";
import { useHistoryNotice } from "./editor/useHistoryNotice";
import { Button, IconButton, Modal, Spinner } from "./ui/controls";
import type { Theme } from "./ui/ThemeSwitcher";
import { ToastProvider } from "./ui/Toast";
import { useStudio } from "./useStudio";

const Playground = import.meta.env.DEV
  ? lazy(async () => ({ default: (await import("./ui/Playground")).Playground }))
  : null;

function useMedia(query: string) {
  const [media] = useState(() => matchMedia(query));
  const [matches, setMatches] = useState(media.matches);
  useEffect(() => {
    const update = () => setMatches(media.matches);
    media.addEventListener("change", update);
    update();
    return () => media.removeEventListener("change", update);
  }, [media]);
  return matches;
}

const themeKey = "studio.appearance";

function initialTheme(): Theme {
  const saved = localStorage.getItem(themeKey);
  return saved === "light" || saved === "dark" ? saved : "system";
}

export function App() {
  const {
    current,
    active,
    revision,
    draft,
    backups,
    items,
    unavailable,
    confirmation,
    busy,
    idle,
    dirty,
    canSave,
    canRestore,
    actions,
  } = useStudio();
  const [theme, updateTheme] = useState(initialTheme);
  function setTheme(next: Theme) {
    updateTheme(next);
    localStorage.setItem(themeKey, next);
  }
  const dark = useMedia("(prefers-color-scheme: dark)");
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme === "system" ? (dark ? "dark" : "light") : theme;
  }, [dark, theme]);
  const reload = () => {
    if (current) actions.open(active ?? current);
  };
  const issue = useHistoryNotice(current, reload);
  const narrow = useMedia("(max-width: 820px)");
  const wide = useMedia("(min-width: 1120px)");
  const usage = current && <ContextUsage doc={current} draft={draft} />;
  const [hidden, setHidden] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [panel, setPanel] = useState<"settings" | "playground" | null>(null);
  const title = active?.title || current?.title || "Untitled thread";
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
          actions.save();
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

  const side = (dismiss?: () => void) => (
    <>
      {dismiss && (
        <IconButton className="absolute top-2.5 right-2" label="Close panel" onClick={dismiss}>
          <Cross />
        </IconButton>
      )}
      <Sidebar
        items={items}
        current={current}
        active={active?.path}
        unavailable={unavailable}
        busy={busy}
        open={(item) => {
          actions.open(item);
          dismiss?.();
        }}
      />
      <div className="flex items-center justify-between border-t border-shell-border px-2 py-2.5">
        <Button
          className="flex-1 justify-start px-2.5"
          variant="tertiary"
          size="small"
          id="settingsButton"
          onClick={() => setPanel("settings")}
        >
          <SettingsGear /> Settings
        </Button>
        {Playground && (
          <IconButton
            id="playgroundButton"
            label="Design system"
            onClick={() => setPanel("playground")}
          >
            <BookOpen />
          </IconButton>
        )}
      </div>
    </>
  );
  return (
    <main className="workspace grid h-full" data-compact={narrow} data-collapsed={hidden}>
      <header className="document-bar col-span-full flex h-(--bar-height) items-center border-b border-shell-border">
        <div className="brand flex h-full w-(--sidebar-width) flex-none items-center border-r border-shell-border">
          <StudioMark />
          <h1 className="text-button-14 whitespace-nowrap" id="studioTitle">
            Context Studio
          </h1>
          <IconButton
            id="toggleThreads"
            className="ml-auto"
            aria-expanded={narrow ? drawer : !hidden}
            label="Toggle threads"
            onClick={() => (narrow ? setDrawer(true) : setHidden(!hidden))}
          >
            <SidebarLeft />
          </IconButton>
        </div>
        {wide && usage}
        {current && (
          <div className="document-actions ml-auto flex items-center">
            {!current.status.idle && (hidden || narrow) && <Spinner label="Running" />}
            {dirty && (
              <span
                id="dirtyBadge"
                className="flex items-center whitespace-nowrap text-muted"
                title="Unsaved changes"
              >
                Unsaved changes
              </span>
            )}
            <IconButton
              id="reloadButton"
              className="data-[issue=true]:text-danger"
              label="Reload conversation"
              title={issue ?? "Reload conversation"}
              aria-description={issue ?? undefined}
              data-issue={Boolean(issue)}
              disabled={busy}
              onClick={reload}
            >
              <RefreshClockwise />
            </IconButton>
            <Button
              id="saveButton"
              aria-label="Save"
              variant="primary"
              size="small"
              disabled={!canSave}
              onClick={actions.save}
              title={issue ?? "Save changes (⌘S)"}
            >
              <FloppyDisk />
              <span>Save</span>
            </Button>
          </div>
        )}
      </header>
      {narrow ? (
        drawer && (
          <Modal className="drawer" headingId="thread-heading" close={() => setDrawer(false)}>
            {side}
          </Modal>
        )
      ) : (
        <aside
          className="panel-left overflow-hidden"
          aria-label="Threads"
          inert={hidden}
          aria-hidden={hidden}
        >
          <div className="sidebar-inner">{side()}</div>
        </aside>
      )}
      <section
        className="editor @container/editor col-start-2 row-start-2 flex min-h-0 min-w-0 flex-col overflow-auto"
        aria-label="Thread editor"
      >
        {!wide && usage}
        {current ? (
          <Editor
            key={revision}
            doc={current}
            draft={draft}
            busy={busy}
            edit={actions.edit}
            toggleDeletion={actions.toggleDeletion}
            fail={actions.fail}
          />
        ) : (
          <Welcome search={search} empty={items?.length === 0} />
        )}
      </section>
      {panel === "settings" && (
        <Settings
          title={current ? title : null}
          close={close}
          idle={idle}
          dirty={dirty}
          backups={backups}
          canRestore={canRestore}
          backup={actions.backup}
          deleteBackup={actions.deleteBackup}
          busy={busy}
          restore={actions.restore}
          theme={theme}
          setTheme={setTheme}
        />
      )}
      {panel === "playground" && Playground && (
        <Suspense fallback={null}>
          <ToastProvider>
            <Playground close={close} theme={theme} setTheme={setTheme} />
          </ToastProvider>
        </Suspense>
      )}
      {confirmation && <ConfirmationDialog {...confirmation} />}
    </main>
  );
}
