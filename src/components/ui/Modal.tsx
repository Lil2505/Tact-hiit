"use client";

import { X } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cn } from "./cn";

/**
 * Modale : panneau ancré en bas sur mobile (pouce), centré sur tablette / desktop.
 * Rayon 20 px, voile sombre, fermeture par Échap ou appui sur le voile.
 */
export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
  size = "md",
}: {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  size?: "md" | "lg" | "full";
}) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panelRef.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
      <div className="absolute inset-0 animate-fade bg-scrim" onClick={onClose} />
      <div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        className={cn(
          "relative flex w-full animate-sheet flex-col rounded-t-xl border border-border/60 bg-surface shadow-float outline-none sm:rounded-xl",
          size === "md" && "max-h-[88dvh] sm:max-w-lg",
          size === "lg" && "max-h-[92dvh] sm:max-w-2xl",
          size === "full" && "h-[94dvh] sm:h-[86dvh] sm:max-w-2xl",
        )}
      >
        <div className="mx-auto mt-2 h-1 w-9 rounded-full bg-border sm:hidden" />
        <div className="flex items-center justify-between gap-3 px-5 pb-2 pt-3 sm:pt-5">
          <h2 id={titleId} className="truncate text-heading">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="-mr-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-text-secondary transition-colors hover:bg-surface-elevated hover:text-text"
          >
            <X size={20} />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-6">{children}</div>
        {footer && <div className="border-t border-border/60 px-5 py-4 pb-safe">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

/** Demande de confirmation : message + actions empilées. */
export function ConfirmModal({
  open,
  onClose,
  title,
  message,
  actions,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  message?: ReactNode;
  actions: ReactNode;
}) {
  return (
    <Modal open={open} onClose={onClose} title={title}>
      {message && <div className="mb-6 text-body text-text-secondary">{message}</div>}
      <div className="flex flex-col gap-2 pb-safe">{actions}</div>
    </Modal>
  );
}
