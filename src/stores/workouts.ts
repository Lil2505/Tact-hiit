"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { cloneWorkout } from "@/features/workout/operations";
import type { Workout } from "@/types/domain";

/**
 * Séances : brouillon en cours de préparation + séances enregistrées.
 * Implémentation locale (localStorage) : fonctionne hors ligne et sans compte.
 * Voir services/workouts pour l'interface de dépôt et l'adaptateur Supabase.
 */
export interface SessionLog {
  id: string;
  workoutId: string;
  name: string;
  completedAt: string;
  durationSec: number;
  rounds: number;
  completed: boolean;
}

interface WorkoutsState {
  saved: Workout[];
  /** Historique des séances réalisées (table workout_sessions côté Supabase). */
  history: SessionLog[];
  logSession: (log: SessionLog) => void;
  draft: Workout | null;
  /** Identifiant de la séance enregistrée en cours de modification (null = nouvelle séance). */
  draftOrigin: string | null;
  draftWarnings: string[];
  setDraft: (w: Workout, opts?: { origin?: string | null; warnings?: string[] }) => void;
  updateDraft: (fn: (w: Workout) => Workout) => void;
  clearDraft: () => void;
  /** Enregistre le brouillon (met à jour la séance d'origine si elle existe). Renvoie l'identifiant. */
  saveDraft: (opts?: { asNew?: boolean; name?: string }) => string | null;
  upsert: (w: Workout) => void;
  remove: (id: string) => void;
  duplicate: (id: string) => Workout | null;
  toggleFavorite: (id: string) => void;
}

export const useWorkouts = create<WorkoutsState>()(
  persist(
    (set, get) => ({
      saved: [],
      history: [],
      logSession: (log) => set((s) => ({ history: [log, ...s.history].slice(0, 200) })),
      draft: null,
      draftOrigin: null,
      draftWarnings: [],
      setDraft: (w, opts) => set({ draft: w, draftOrigin: opts?.origin ?? null, draftWarnings: opts?.warnings ?? [] }),
      updateDraft: (fn) => {
        const d = get().draft;
        if (d) set({ draft: fn(d) });
      },
      clearDraft: () => set({ draft: null, draftOrigin: null, draftWarnings: [] }),
      saveDraft: (opts) => {
        const { draft, draftOrigin, saved } = get();
        if (!draft) return null;
        const now = new Date().toISOString();
        const name = opts?.name?.trim() || draft.name;
        if (draftOrigin && !opts?.asNew && saved.some((w) => w.id === draftOrigin)) {
          const updated = { ...draft, id: draftOrigin, name, updatedAt: now };
          set({ saved: saved.map((w) => (w.id === draftOrigin ? updated : w)), draft: updated });
          return draftOrigin;
        }
        const fresh = opts?.asNew || saved.some((w) => w.id === draft.id) ? cloneWorkout(draft, { name }) : { ...draft, name, createdAt: now, updatedAt: now };
        set({ saved: [fresh, ...saved], draft: fresh, draftOrigin: fresh.id });
        return fresh.id;
      },
      upsert: (w) =>
        set((s) => ({
          saved: s.saved.some((x) => x.id === w.id) ? s.saved.map((x) => (x.id === w.id ? w : x)) : [w, ...s.saved],
        })),
      remove: (id) =>
        set((s) => ({
          saved: s.saved.filter((w) => w.id !== id),
          draftOrigin: s.draftOrigin === id ? null : s.draftOrigin,
        })),
      duplicate: (id) => {
        const src = get().saved.find((w) => w.id === id);
        if (!src) return null;
        const copy = cloneWorkout(src, { name: `${src.name} (copie)` });
        set((s) => ({ saved: [copy, ...s.saved] }));
        return copy;
      },
      toggleFavorite: (id) =>
        set((s) => ({ saved: s.saved.map((w) => (w.id === id ? { ...w, favorite: !w.favorite } : w)) })),
    }),
    { name: "tacthiit:workouts", version: 1 },
  ),
);
