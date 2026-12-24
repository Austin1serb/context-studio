import { BookOpen, Cross, SettingsGear } from "@nebutra/icons";
import { Sidebar, type SidebarProps } from "../sidebar/sidebar";
import { Button, IconButton, Modal } from "../ui/controls";

interface ThreadPanelProps {
  narrow: boolean;
  drawer: boolean;
  hidden: boolean;
  closeDrawer: () => void;
  settings: () => void;
  playground?: () => void;
  threads: SidebarProps;
}

export function ThreadPanel({
  narrow,
  drawer,
  hidden,
  closeDrawer,
  settings,
  playground,
  threads,
}: ThreadPanelProps) {
  function content(dismiss?: () => void) {
    return (
      <>
        {dismiss && (
          <IconButton className="absolute top-2.5 right-2" label="Close panel" onClick={dismiss}>
            <Cross />
          </IconButton>
        )}
        <Sidebar
          {...threads}
          open={(item) => {
            threads.open(item);
            dismiss?.();
          }}
        />
        <div className="flex items-center justify-between border-t border-shell-border px-2 py-2.5">
          <Button
            className="flex-1 justify-start px-2.5"
            variant="tertiary"
            size="small"
            id="settingsButton"
            onClick={settings}
          >
            <SettingsGear /> Settings
          </Button>
          {playground && (
            <IconButton id="playgroundButton" label="Design system" onClick={playground}>
              <BookOpen />
            </IconButton>
          )}
        </div>
      </>
    );
  }
  if (narrow) {
    return drawer ? (
      <Modal className="drawer" headingId="thread-heading" close={closeDrawer}>
        {content}
      </Modal>
    ) : null;
  }
  return (
    <aside
      className="panel-left overflow-hidden"
      aria-label="Threads"
      inert={hidden}
      aria-hidden={hidden}
    >
      <div className="sidebar-inner">{content()}</div>
    </aside>
  );
}
