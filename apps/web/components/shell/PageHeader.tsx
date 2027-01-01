import type { ReactNode } from "react";

interface PageHeaderProps {
  label: string;
  title: string;
  description?: string;
  children?: ReactNode;
}

/** Header of the pages with tables and settings. */
export function PageHeader({ label, title, description, children }: PageHeaderProps) {
  return (
    <header className="flex flex-wrap justify-between gap-x-4 gap-y-2 pr-6 pb-4 pl-4">
      <h1 className="font-bold">{title}</h1>
      {children ? <div className="flex flex-wrap items-start gap-4">{children}</div> : null}
      <p className="mt-2 w-full text-fg-3">{description ?? `${label}.`}</p>
    </header>
  );
}
