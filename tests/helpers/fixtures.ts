import { NATIVE_EXERCISES } from "@/data/exercises";
import { generateWorkout, type GenerateResult } from "@/generator";
import type { Exercise, GeneratorParams, Workout } from "@/types/domain";

export const LIB = NATIVE_EXERCISES;
export const byId = (id: string) => LIB.find((e) => e.id === id)!;

export function params(patch: Partial<GeneratorParams> = {}): GeneratorParams {
  return {
    durationMin: 20,
    intensity: "soutenue",
    sessionType: "full_body",
    equipment: ["poids_du_corps"],
    interval: null,
    alternation: null,
    excludedExerciseIds: [],
    seed: 42,
    ...patch,
  };
}

export function gen(patch: Partial<GeneratorParams> = {}, library: Exercise[] = LIB): Workout {
  const r = generateWorkout(params(patch), { library });
  if (!r.ok) throw new Error(`Génération impossible : ${r.error.message} ${r.error.reasons.join(" ")}`);
  return r.workout;
}

export function genResult(patch: Partial<GeneratorParams> = {}, library: Exercise[] = LIB): GenerateResult {
  return generateWorkout(params(patch), { library });
}

export const seeds = (n: number, start = 1) => Array.from({ length: n }, (_, i) => start + i * 7919);

export const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);

/** Exercices « B » (hors exercice récurrent). */
export const mains = (w: Workout) => w.items.filter((i) => i.role === "main");
