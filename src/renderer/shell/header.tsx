import { SidebarLeft } from "@nebutra/icons";
import type { ReactNode } from "react";
import { IconButton } from "../ui/controls";
import { StudioMark } from "./studio-mark";

export function Header({
  expanded,
  toggle,
  children,
}: {
  expanded: boolean;
  toggle: () => void;
  children: ReactNode;
}) {
  return (
    <header className="document-bar col-span-full flex h-(--bar-height) items-center border-b border-shell-border">
      <div className="brand flex h-full w-(--sidebar-width) flex-none items-center border-r border-shell-border">
        <StudioMark />
        <h1 className="text-button-14 whitespace-nowrap" id="studioTitle">
          Context Studio
        </h1>
        <IconButton
          id="toggleThreads"
          className="ml-auto"
          aria-expanded={expanded}
          label="Toggle threads"
          onClick={toggle}
        >
          <SidebarLeft />
        </IconButton>
      </div>
      {children}
    </header>
  );
}
