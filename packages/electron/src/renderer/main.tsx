import {
  BookOpen,
  ClockRewind,
  Cross,
  Eye,
  FloppyDisk,
  Pencil,
  RefreshClockwise,
  SidebarLeft,
  SidebarRight,
} from "@nebutra/icons";
import { type ReactNode, useEffect, useLayoutEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { ConfirmDialog } from "./ConfirmDialog";
import { Editor } from "./Editor";
import { Inspector } from "./Inspector";
import { Playground } from "./Playground";
import { Sidebar } from "./Sidebar";
import { Badge, Button, IconButton, Modal, ThemeToggle } from "./ui/controls";
import { useStudio } from "./useStudio";
import { StudioMark, Welcome } from "./Welcome";
import "./styles.css";

const browserDev = import.meta.env.DEV && import.meta.env.MODE === "browser";
if (browserDev) {
  window.studio = (await import("./browser")).browserStudio;
}

const themeKey = "context-studio-theme";
function useTheme() {
  const [dark, setDark] = useState(
    () =>
      (localStorage.getItem(themeKey) ??
        (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark")) === "dark",
  );
  useLayoutEffect(() => {
    const theme = dark ? "dark" : "light";
    document.documentElement.dataset.theme = theme;
    localStorage.setItem(themeKey, theme);
  }, [dark]);
  return { dark, toggle: () => setDark(!dark) };
}
function useCompact(width: number) {
  const [media] = useState(() => matchMedia(`(max-width: ${width}px)`));
  const [compact, setCompact] = useState(media.matches);
  useEffect(() => {
    function update() {
      setCompact(media.matches);
    }
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, [media]);
  return compact;
}

function Panel({
  side,
  compact,
  show,
  close,
  children,
}: {
  side: "left" | "right";
  compact: boolean;
  show: boolean;
  close: () => void;
  children: ReactNode;
}) {
  const name = side === "left" ? "Threads" : "Inspector";
  if (!compact)
    return (
      <aside hidden={!show} className={`panel-${side}`} aria-label={name}>
        {children}
      </aside>
    );
  if (!show) return null;
  return (
    <Modal className={`drawer drawer-${side}`} headingId="drawerLabel" close={close}>
      <div className="drawer-bar">
        <strong id="drawerLabel">{name}</strong>
        <IconButton label="Close panel" onClick={close}>
          <Cross />
        </IconButton>
      </div>
      <div className={`panel-${side}`}>{children}</div>
    </Modal>
  );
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
    offline,
    busy,
    idle,
    dirty,
    stale,
    canSave,
    canRestore,
    actions,
  } = useStudio();
  const theme = useTheme();
  const [dialog, setDialog] = useState<"offline" | "save" | null>(null);
  const [playground, setPlayground] = useState(false);
  const active = items?.find((i) => i.path === current?.path);
  const title = active?.title || current?.title || "Untitled thread";
  const narrow = useCompact(820);
  const medium = useCompact(1140);
  const [hideThreads, setHideThreads] = useState(false);
  const [hideInspector, setHideInspector] = useState(false);
  const [drawer, setDrawer] = useState<"left" | "right" | null>(null);
  const threads = narrow ? drawer === "left" : !hideThreads;
  const inspector = medium ? drawer === "right" : !hideInspector;
  const close = () => setDrawer(null);
  useEffect(() => {
    if ((!narrow && drawer === "left") || (!medium && drawer === "right")) setDrawer(null);
  }, [narrow, medium, drawer]);
  function search() {
    if (narrow) setDrawer("left");
    else setHideThreads(false);
    requestAnimationFrame(() => document.querySelector<HTMLInputElement>("#searchInput")?.select());
  }
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (
        (e.metaKey || e.ctrlKey) &&
        e.key.toLowerCase() === "k" &&
        !document.querySelector("dialog[open]")
      ) {
        e.preventDefault();
        search();
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  });
  return (
    <>
      <header className="topbar">
        <div className="brand">
          <IconButton
            id="toggleThreads"
            aria-expanded={threads}
            label="Toggle threads"
            onClick={() => (narrow ? setDrawer("left") : setHideThreads(!hideThreads))}
          >
            <SidebarLeft size={18} />
          </IconButton>
          <span className="divider" />
          <StudioMark />
          <h1 className="text-heading-16">Context Studio</h1>
          <Badge
            id="modeLabel"
            tone={offline ? "amber" : "gray"}
            title={
              offline
                ? "Keep Codex closed until you quit Context Studio."
                : "Save and restore disabled. Manual backups are available."
            }
          >
            {offline ? <Pencil size={12} /> : <Eye size={14} />}{" "}
            {offline ? "Offline editing" : "Preview"}
          </Badge>
        </div>
        <div className="top-actions">
          {dirty && (
            <span id="dirtyBadge" className="text-label-13">
              <span />
              Unsaved changes
            </span>
          )}
          {!offline && (
            <Button
              size="small"
              id="offlineButton"
              onClick={() => setDialog("offline")}
              disabled={busy || browserDev}
              aria-label="Enable offline editing"
              title={
                browserDev
                  ? "Open the desktop app to enable offline editing"
                  : "Enable offline editing"
              }
            >
              <Pencil size={14} />
              <span>Enable offline editing</span>
            </Button>
          )}
          {current && (
            <>
              <Button
                size="small"
                id="backupButton"
                disabled={!idle}
                onClick={actions.backup}
                title="Create a backup"
                aria-label="Back up"
              >
                <ClockRewind size={15} />
                <span>Back up</span>
              </Button>
              <IconButton
                id="reloadButton"
                label="Reload thread"
                disabled={busy}
                onClick={() => actions.open(current)}
              >
                <RefreshClockwise />
              </IconButton>
              <Button
                size="small"
                id="saveButton"
                variant="primary"
                title={offline ? "Save changes" : "Close Codex and enable offline editing to save."}
                aria-label="Save changes"
                disabled={!canSave}
                onClick={() => setDialog("save")}
              >
                <FloppyDisk size={14} />
                <span>Save changes</span>
              </Button>
            </>
          )}
          <span className="divider" />
          <ThemeToggle {...theme} />
          {current && (
            <IconButton
              id="toggleInspector"
              label="Toggle inspector"
              aria-expanded={inspector}
              onClick={() => (medium ? setDrawer("right") : setHideInspector(!hideInspector))}
            >
              <SidebarRight size={18} />
            </IconButton>
          )}
        </div>
      </header>
      <main className="workspace">
        <Panel side="left" compact={narrow} show={threads} close={close}>
          <Sidebar
            items={items}
            active={current?.path}
            error={error}
            refresh={() => void actions.refresh()}
            open={(item) => {
              actions.open(item);
              close();
            }}
            busy={busy}
          />
          <div className="sidebar-footer">
            <Button
              variant="tertiary"
              size="small"
              id="playgroundButton"
              onClick={() => setPlayground(true)}
            >
              <BookOpen />
              Design system
            </Button>
          </div>
        </Panel>
        <section className="editor" aria-label="Thread editor">
          {current ? (
            <Editor
              key={revision}
              doc={current}
              title={title}
              subagent={Boolean(active?.isSubagent)}
              draft={draft}
              busy={busy}
              edit={actions.edit}
              toggleDeletion={actions.toggleDeletion}
              fail={actions.fail}
            />
          ) : (
            <Welcome
              search={search}
              offline={offline}
              empty={items?.length === 0}
              refresh={() => void actions.refresh()}
            />
          )}
        </section>
        {current && (
          <Panel side="right" compact={medium} show={inspector} close={close}>
            <Inspector
              current={current}
              stale={stale}
              {...draft}
              backups={backups}
              canRestore={canRestore}
              restore={actions.restore}
            />
          </Panel>
        )}
      </main>
      {notice && (
        <div
          role="status"
          id="toast"
          className={`material-menu toast ${notice.error ? "error" : ""} ${notice.centered ? "centered" : ""}`}
        >
          {notice.text}
        </div>
      )}
      {dialog && (
        <ConfirmDialog
          mode={dialog}
          doc={current}
          draft={draft}
          title={title}
          canSave={canSave}
          close={() => setDialog(null)}
          save={actions.save}
          enable={actions.enableOffline}
        />
      )}
      {playground && <Playground {...theme} close={() => setPlayground(false)} />}
    </>
  );
}
const root = document.getElementById("root");
if (!root) throw new Error("Editor root missing");
createRoot(root).render(<App />);
