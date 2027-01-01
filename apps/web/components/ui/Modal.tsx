"use client";
import { useId, useRef, type ReactNode } from "react";
import { useDialogFocus } from "@/hooks/useDialogFocus";

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  width?: number;
}

/** Centred modal dialog. Esc and the close button close it. Focus stays inside. */
export function Modal({ open, onClose, title, description, children, footer, width = 560 }: ModalProps) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const descId = useId();
  useDialogFocus(open, onClose, ref);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 p-4 sm:items-center">
      <div aria-hidden className="absolute inset-0" onClick={onClose} />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        tabIndex={-1}
        className="af-card relative z-10 flex max-h-[calc(100vh-2rem)] w-full flex-col"
        data-tone="pink"
        style={{ maxWidth: width * 1.15 }}
      >
        <header className="af-cap">
          <h2 id={titleId}>{title}</h2>
          <button type="button" className="hover:text-primary" onClick={onClose} aria-label="Close dialog">
            <span className="text-fg">esc</span> close
          </button>
        </header>
        {description ? (
          <p id={descId} className="pt-2 text-fg-3">
            {description}
          </p>
        ) : null}
        <div className="-mx-2 min-h-0 flex-1 overflow-y-auto px-2 py-4">{children}</div>
        {footer ? <footer className="pb-2">{footer}</footer> : null}
      </div>
    </div>
  );
}
