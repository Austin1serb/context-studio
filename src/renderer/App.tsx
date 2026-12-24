import {
  BookOpen,
  Clock,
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
import { Editor } from "./editor/Editor";
import { Badge, Button, IconButton, Modal } from "./ui/controls";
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

export function App() {
  const {
    current,
    revision,
    draft,
    backups,
    items,
    error,
    notice,
    confirmation,
    busy,
    idle,
    dirty,
    canSave,
    canRestore,
    actions,
  } = useStudio();
  const dark = useMedia("(prefers-color-scheme: dark)");
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  }, [dark]);
  const narrow = useMedia("(max-width: 820px)");
  const [hidden, setHidden] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [panel, setPanel] = useState<"settings" | "playground" | null>(null);
  const active = items?.find((item) => item.path === current?.path);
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
        <IconButton className="drawer-close" label="Close panel" onClick={dismiss}>
          <Cross />
        </IconButton>
      )}
      <Sidebar
        items={items}
        current={current}
        error={error}
        busy={busy}
        open={(item) => {
          actions.open(item);
          dismiss?.();
        }}
      />
      <div className="sidebar-footer">
        <Button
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
  const message = notice && (
    <div role="status" id="toast" className={`material-menu toast ${notice.error ? "error" : ""}`}>
      {notice.text}
    </div>
  );
  return (
    <main className="workspace" data-compact={narrow} data-collapsed={hidden}>
      <header className="document-bar">
        <IconButton
          id="toggleThreads"
          aria-expanded={narrow ? drawer : !hidden}
          label="Toggle threads"
          onClick={() => (narrow ? setDrawer(true) : setHidden(!hidden))}
        >
          <SidebarLeft size={18} />
        </IconButton>
        <div className="brand">
          <StudioMark />
          <h1 className="text-heading-16" id="studioTitle">
            Context Studio
          </h1>
        </div>
        {current && (
          <>
            {!current.status.idle && (
              <Badge tone="amber" title="Running" className="running-badge">
                <Clock size={14} aria-hidden="true" />
                Running
              </Badge>
            )}
            <div className="document-actions">
              {dirty && (
                <span id="dirtyBadge" title="Unsaved changes">
                  Unsaved changes
                </span>
              )}
              <IconButton
                id="reloadButton"
                label="Reload conversation"
                disabled={busy}
                onClick={() => actions.open(current)}
              >
                <RefreshClockwise size={16} />
              </IconButton>
              <Button
                id="saveButton"
                aria-label="Save"
                variant="primary"
                size="small"
                disabled={!canSave}
                onClick={actions.save}
                title="Save changes (⌘S)"
              >
                <FloppyDisk size={14} />
                <span>Save</span>
              </Button>
            </div>
          </>
        )}
      </header>
      {narrow ? (
        drawer && (
          <Modal className="drawer" headingId="thread-heading" close={() => setDrawer(false)}>
            {side}
          </Modal>
        )
      ) : (
        <aside className="panel-left" aria-label="Threads" inert={hidden} aria-hidden={hidden}>
          <div className="sidebar-inner">{side()}</div>
        </aside>
      )}
      <section className="editor" aria-label="Thread editor">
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
      {panel !== "settings" && message}
      {panel === "settings" && (
        <Settings
          title={current ? title : null}
          close={close}
          idle={idle}
          dirty={dirty}
          backups={backups}
          canRestore={canRestore}
          backup={actions.backup}
          restore={actions.restore}
        >
          {message}
        </Settings>
      )}
      {panel === "playground" && Playground && (
        <Suspense fallback={null}>
          <Playground close={close} />
        </Suspense>
      )}
      {confirmation && <ConfirmationDialog {...confirmation} />}
    </main>
  );
}
