import type { ReactNode } from "react";

interface PanelProps {
  title: string;
  /** Kept for callers; not shown (no eyebrow labels over headings). */
  label?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
  id?: string;
}

/** A dashboard panel: a box with its title on the line and its controls in the first row. */
export function Panel({ title, actions, children, className = "", bodyClassName = "", id }: PanelProps) {
  const headingId = id ? `${id}-title` : undefined;
  return (
    <section id={id} aria-labelledby={headingId} className={`af-panel flex min-h-0 min-w-0 flex-col pt-2 ${className}`}>
      <header className="af-cap">
        <h2 id={headingId}>{title}</h2>
      </header>
      {actions ? <div className="flex flex-wrap items-center justify-end gap-2 px-3 pb-2">{actions}</div> : null}
      <div className={`relative min-h-0 flex-1 ${bodyClassName}`}>{children}</div>
    </section>
  );
}
