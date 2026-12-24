import type { ReactNode } from "react";

export function ListMessage({ children }: { children: ReactNode }) {
  return (
    <div className="px-2 py-6 text-center text-[13px] wrap-anywhere text-muted">{children}</div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  children,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <div className="ui-empty flex flex-col items-center justify-center gap-2.5 px-4 text-center">
      {icon}
      <h2 className="text-heading-24">{title}</h2>
      {description && (
        <p className="text-copy-14 max-w-[40ch] text-balance text-muted">{description}</p>
      )}
      {children}
    </div>
  );
}
