import type { ReactNode } from "react";

export function Specimen({ name, children }: { name: string; children: ReactNode }) {
  return (
    <section className="pg-specimen grid py-7 first:pt-0">
      <h2 className="text-heading-14 py-1.5">{name}</h2>
      <div className="grid grid-cols-1 gap-4">{children}</div>
    </section>
  );
}

export function ExampleRow({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-3 [&_.ui-button]:capitalize">{children}</div>
  );
}
