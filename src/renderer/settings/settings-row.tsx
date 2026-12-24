import type { ReactNode } from "react";
import { cn } from "../../utils";

interface SettingsRowProps {
  standalone?: boolean;
  title: string;
  description: string;
  children: ReactNode;
}

export function SettingsRow({ standalone, title, description, children }: SettingsRowProps) {
  const Row = standalone ? "section" : "div";
  return (
    <Row
      className={cn("flex flex-wrap items-center gap-4 p-4", standalone && "material-small mb-6")}
    >
      <div className="min-w-[min(180px,100%)] flex-1 wrap-anywhere">
        <h2 className="text-heading-16">{title}</h2>
        <p className="mt-1 text-muted">{description}</p>
      </div>
      {children}
    </Row>
  );
}
