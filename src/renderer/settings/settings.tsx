import { ArrowLeft } from "@nebutra/icons";
import type { ComponentProps } from "react";
import { Button, Modal } from "../ui/controls";
import { Appearance } from "./appearance";
import { Backups, type BackupsProps } from "./backups";
import { VersionHistory, type VersionHistoryProps } from "./version-history";

type SettingsProps = BackupsProps &
  VersionHistoryProps & {
    close: () => void;
    appearance: ComponentProps<typeof Appearance>;
  };

export function Settings({
  close,
  appearance,
  title,
  idle,
  dirty,
  backup,
  ...versions
}: SettingsProps) {
  return (
    <Modal fullscreen className="settings" headingId="settings-title" close={close}>
      {(dismiss) => (
        <div className="m-auto w-full max-w-186 px-6 py-7">
          <Button className="-ml-3 text-muted" variant="tertiary" size="small" onClick={dismiss}>
            <ArrowLeft />
            Back to editor
          </Button>
          <h1 id="settings-title" className="text-heading-24 mt-7 mb-5">
            Settings
          </h1>
          <Appearance {...appearance} />
          <Backups title={title} idle={idle} dirty={dirty} backup={backup} />
          {title && <VersionHistory {...versions} />}
        </div>
      )}
    </Modal>
  );
}
