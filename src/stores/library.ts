"use client";

import { useMemo } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { NATIVE_EXERCISES } from "@/data/exercises";
import { NATIVE_EQUIPMENT, type EquipmentDef } from "@/data/taxonomy";
import type { Exercise } from "@/types/domain";

/**
 * Bibliothèque locale :
 *  - exercices natifs (code) + surcharges d'administration (mode local) ;
 *  - exercices personnalisés de l'utilisateur, utilisés par le générateur comme les natifs ;
 *  - matériel personnalisé.
 * En production, les surcharges natives seront gérées côté Supabase (table exercises, rôle admin).
 */
interface LibraryState {
  customExercises: Exercise[];
  overrides: Record<string, Partial<Exercise>>;
  customEquipment: EquipmentDef[];
  upsertCustom: (ex: Exercise) => void;
  removeCustom: (id: string) => void;
  setOverride: (id: string, patch: Partial<Exercise>) => void;
  resetOverride: (id: string) => void;
  addEquipment: (eq: EquipmentDef) => void;
  removeEquipment: (id: string) => void;
}

export const useLibraryStore = create<LibraryState>()(
  persist(
    (set) => ({
      customExercises: [],
      overrides: {},
      customEquipment: [],
      upsertCustom: (ex) =>
        set((s) => {
          const exists = s.customExercises.some((e) => e.id === ex.id);
          return {
            customExercises: exists
              ? s.customExercises.map((e) => (e.id === ex.id ? ex : e))
              : [...s.customExercises, ex],
          };
        }),
      removeCustom: (id) => set((s) => ({ customExercises: s.customExercises.filter((e) => e.id !== id) })),
      setOverride: (id, patch) =>
        set((s) => ({ overrides: { ...s.overrides, [id]: { ...s.overrides[id], ...patch } } })),
      resetOverride: (id) =>
        set((s) => {
          const next = { ...s.overrides };
          delete next[id];
          return { overrides: next };
        }),
      addEquipment: (eq) =>
        set((s) => ({ customEquipment: [...s.customEquipment.filter((e) => e.id !== eq.id), eq] })),
      removeEquipment: (id) => set((s) => ({ customEquipment: s.customEquipment.filter((e) => e.id !== id) })),
    }),
    { name: "tacthiit:library", version: 1 },
  ),
);

export function mergeLibrary(
  custom: Exercise[],
  overrides: Record<string, Partial<Exercise>>,
): Exercise[] {
  return [
    ...NATIVE_EXERCISES.map((e) => (overrides[e.id] ? { ...e, ...overrides[e.id], id: e.id, source: "native" as const } : e)),
    ...custom,
  ];
}

/** Bibliothèque complète (natifs surchargés + personnalisés). */
export function useLibrary(): Exercise[] {
  const custom = useLibraryStore((s) => s.customExercises);
  const overrides = useLibraryStore((s) => s.overrides);
  return useMemo(() => mergeLibrary(custom, overrides), [custom, overrides]);
}

export function useEquipmentList(): EquipmentDef[] {
  const custom = useLibraryStore((s) => s.customEquipment);
  return useMemo(() => [...NATIVE_EQUIPMENT, ...custom], [custom]);
}

export function getLibrarySnapshot(): Exercise[] {
  const s = useLibraryStore.getState();
  return mergeLibrary(s.customExercises, s.overrides);
}
