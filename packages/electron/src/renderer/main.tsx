import {
  BookOpen,
  Cross,
  FloppyDisk,
  Information,
  RefreshClockwise,
  SettingsGear,
  SidebarLeft,
} from "@nebutra/icons";
import { lazy, Suspense, useEffect, useLayoutEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { ConfirmationDialog, ConversationInfo, Settings } from "./Details";
import { Editor } from "./Editor";
import { Sidebar } from "./Sidebar";
import { Badge, Button, IconButton, Modal } from "./ui/controls";
import { useStudio } from "./useStudio";
import { StudioMark, Welcome } from "./Welcome";
import "./styles.css";

if (import.meta.env.DEV && import.meta.env.MODE === "browser") {
  window.studio = (await import("./browser")).browserStudio;
}
const Playground = import.meta.env.DEV
  ? lazy(async () => ({ default: (await import("./Playground")).Playground }))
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

function App() {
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
  const [panel, setPanel] = useState<"settings" | "info" | "playground" | null>(null);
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
        active={current?.path}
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
            <div className="document-title">
              <h2 className="text-heading-16" id="fileTitle" title={title}>
                {title}
              </h2>
              <IconButton label="Conversation info" onClick={() => setPanel("info")}>
                <Information size={16} />
              </IconButton>
              {!current.status.idle && <Badge tone="amber">Running</Badge>}
            </div>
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
      {current && panel === "info" && <ConversationInfo doc={current} close={close} />}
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
const root = document.getElementById("root");
if (root) createRoot(root).render(<App />);
