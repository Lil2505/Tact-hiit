"use client";

import { useCallback, useMemo } from "react";
import { generateWorkout, type GenerateResult } from "@/generator";
import { useEquipmentList, useLibrary } from "@/stores/library";
import { useSettings, type QuickParams } from "@/stores/settings";
import type { Workout } from "@/types/domain";

/** Lie le moteur (pur) aux données locales : bibliothèque, exclusions, libellés de matériel. */
export function useGenerate() {
  const library = useLibrary();
  const excluded = useSettings((s) => s.excludedExerciseIds);
  const equipment = useEquipmentList();
  const labels = useMemo(() => Object.fromEntries(equipment.map((e) => [e.id, e.label])), [equipment]);

  return useCallback(
    (params: QuickParams, opts: { preserve?: Pick<Workout, "items" | "rounds" | "roundRest">; seed?: number } = {}): GenerateResult =>
      generateWorkout(
        { ...params, excludedExerciseIds: excluded, seed: opts.seed },
        { library, preserve: opts.preserve, equipmentLabels: labels },
      ),
    [library, excluded, labels],
  );
}
