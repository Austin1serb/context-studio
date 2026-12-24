import { SidebarLeft } from "@nebutra/icons";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "../../utils";
import { IconButton } from "../ui/controls";
import { StudioMark } from "./studio-mark";

export function ThreadsToggle(props: Omit<ComponentProps<typeof IconButton>, "label">) {
  return (
    <IconButton label="Toggle threads" {...props}>
      <SidebarLeft />
    </IconButton>
  );
}

export function Header({
  expanded,
  drawer,
  toggle,
  children,
}: {
  expanded: boolean;
  drawer: boolean;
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
        <ThreadsToggle
          id={drawer ? undefined : "toggleThreads"}
          className={cn("ml-auto [anchor-name:--threads-toggle]", drawer && "invisible")}
          aria-expanded={expanded}
          onClick={toggle}
        />
      </div>
      {children}
    </header>
  );
}
