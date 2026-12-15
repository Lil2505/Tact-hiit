"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { GeneratorParams } from "@/types/domain";

export type QuickParams = Omit<GeneratorParams, "seed" | "excludedExerciseIds">;

export const DEFAULT_PARAMS: QuickParams = {
  durationMin: 20,
  intensity: "soutenue",
  sessionType: "full_body",
  equipment: ["poids_du_corps"],
  interval: null,
  alternation: null,
};

interface SettingsState {
  sound: boolean;
  voice: boolean;
  countdownBeeps: boolean;
  vibrate: boolean;
  keepAwake: boolean;
  prepSeconds: number;
  /** Derniers paramètres utilisés : valeurs par défaut du générateur. */
  lastParams: QuickParams;
  /** Exercices que l'utilisateur ne veut jamais voir générés. */
  excludedExerciseIds: string[];
  displayName: string;
  set: (patch: Partial<Omit<SettingsState, "set" | "toggleExcluded">>) => void;
  toggleExcluded: (id: string) => void;
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      sound: true,
      voice: true,
      countdownBeeps: true,
      vibrate: true,
      keepAwake: true,
      prepSeconds: 10,
      lastParams: DEFAULT_PARAMS,
      excludedExerciseIds: [],
      displayName: "",
      set: (patch) => set(patch),
      toggleExcluded: (id) =>
        set((s) => ({
          excludedExerciseIds: s.excludedExerciseIds.includes(id)
            ? s.excludedExerciseIds.filter((x) => x !== id)
            : [...s.excludedExerciseIds, id],
        })),
    }),
    { name: "tacthiit:settings", version: 1 },
  ),
);
