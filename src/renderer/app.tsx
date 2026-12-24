import { lazy, Suspense } from "react";
import { ContextUsage } from "./editor/context-usage";
import { Editor } from "./editor/editor";
import { useHistoryNotice } from "./editor/use-history-notice";
import { Settings } from "./settings/settings";
import { DocumentActions } from "./shell/document-actions";
import { Header } from "./shell/header";
import { ThreadPanel } from "./shell/thread-panel";
import { useAppearance } from "./shell/use-appearance";
import { useNavigation } from "./shell/use-navigation";
import { Welcome } from "./shell/welcome";
import { ConfirmationDialog } from "./ui/confirmation-dialog";
import { ToastProvider } from "./ui/toast";
import { useStudio } from "./use-studio";

const Playground = import.meta.env.DEV
  ? lazy(async () => ({ default: (await import("./playground/playground")).Playground }))
  : null;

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
  const appearance = useAppearance();
  const {
    narrow,
    wide,
    hidden,
    drawer,
    closeDrawer,
    toggleThreads,
    search,
    panel,
    setPanel,
    close,
  } = useNavigation(actions.save);
  const reload = () => {
    if (current) actions.open(active ?? current);
  };
  const issue = useHistoryNotice(current, reload);
  const usage = current && <ContextUsage doc={current} draft={draft} />;
  const title = active?.title || current?.title || "Untitled thread";
  return (
    <main className="workspace grid h-full" data-compact={narrow} data-collapsed={hidden}>
      <Header expanded={narrow ? drawer : !hidden} drawer={narrow && drawer} toggle={toggleThreads}>
        {wide && usage}
        {current && (
          <DocumentActions
            running={!current.status.idle && (hidden || narrow)}
            dirty={dirty}
            busy={busy}
            canSave={canSave}
            issue={issue}
            reload={reload}
            save={actions.save}
          />
        )}
      </Header>
      <ThreadPanel
        narrow={narrow}
        drawer={drawer}
        hidden={hidden}
        closeDrawer={closeDrawer}
        settings={() => setPanel("settings")}
        playground={Playground ? () => setPanel("playground") : undefined}
        threads={{ items, current, active: active?.path, unavailable, busy, open: actions.open }}
      />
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
          appearance={appearance}
        />
      )}
      {panel === "playground" && Playground && (
        <Suspense fallback={null}>
          <ToastProvider>
            <Playground close={close} {...appearance} />
          </ToastProvider>
        </Suspense>
      )}
      {confirmation && <ConfirmationDialog {...confirmation} />}
    </main>
  );
}
