import type { ReactNode } from "react";
import { errorMessage } from "@/lib/api";

/** The frame of a page: its name, one quiet line, and the boxes. */
export function WorkPage({ title, soft, text, actions, children }: { title: string; soft?: string; text?: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <div className="af-page">
      <header className="flex flex-wrap justify-between gap-x-4 gap-y-2">
        <h1 className="min-w-0 truncate font-bold">{title}</h1>
        {actions ? <div className="flex flex-wrap items-start gap-x-4 gap-y-2">{actions}</div> : null}
        {soft || text ? (
          <p className="mt-2 w-full text-fg-3">
            {soft}
            {soft && text ? " " : null}
            {text}
          </p>
        ) : null}
      </header>
      {children}
    </div>
  );
}

/** A box with its title on the line. */
export function Card({
  title,
  aside,
  tone,
  children,
  className = "",
}: {
  title?: string;
  aside?: ReactNode;
  tone?: "you" | "pink";
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`af-card ${className}`} data-tone={tone} aria-label={title}>
      {title || aside ? (
        <header className="af-cap">
          {title ? <h2>{title}</h2> : <span />}
          {aside ? <div className="truncate max-md:hidden">{aside}</div> : null}
        </header>
      ) : null}
      {children}
    </section>
  );
}

export function Problem({ error }: { error: unknown }) {
  if (!error) return null;
  return (
    <p role="alert" className="text-red">
      ✗ {errorMessage(error)}
    </p>
  );
}

export function Loading({ text = "Loading…" }: { text?: string }) {
  return (
    <p role="status" className="px-4 text-fg-3">
      <span className="af-spin" /> {text}
    </p>
  );
}

export function Working({ label = "Working" }: { label?: string }) {
  return <span className="af-glyph af-spin" role="img" aria-label={label} />;
}
