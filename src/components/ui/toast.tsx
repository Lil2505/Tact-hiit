"use client";

import { CheckCircle2 } from "lucide-react";
import { create } from "zustand";

interface ToastState {
  message: string | null;
  key: number;
  show: (message: string) => void;
}

let timer: ReturnType<typeof setTimeout> | undefined;

export const useToast = create<ToastState>((set) => ({
  message: null,
  key: 0,
  show: (message) => {
    clearTimeout(timer);
    set((s) => ({ message, key: s.key + 1 }));
    timer = setTimeout(() => set({ message: null }), 2600);
  },
}));

/** Retour visuel immédiat après une action. */
export const toast = (message: string) => useToast.getState().show(message);

export function Toaster() {
  const { message, key } = useToast();
  if (!message) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[60] flex justify-center px-4 lg:bottom-8" aria-live="polite">
      <div
        key={key}
        className="flex animate-enter items-center gap-2 rounded-md border border-border bg-surface-elevated px-4 py-3 text-small font-medium text-text shadow-float"
      >
        <CheckCircle2 size={16} className="text-primary" />
        {message}
      </div>
    </div>
  );
}
