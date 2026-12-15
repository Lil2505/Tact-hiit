import type { Workout } from "@/types/domain";

interface Timed {
  work: number;
  rest: number;
}

/** Durée d'un round : pas de repos après le dernier exercice (la récup inter-rounds prend le relais). */
export function roundDuration(items: Timed[]): number {
  if (items.length === 0) return 0;
  let total = 0;
  items.forEach((it, i) => {
    total += it.work;
    if (i < items.length - 1) total += it.rest;
  });
  return total;
}

/** Durée totale estimée (secondes), hors décompte de préparation. */
export function workoutDuration(w: Pick<Workout, "items" | "rounds" | "roundRest">): number {
  if (w.items.length === 0 || w.rounds <= 0) return 0;
  return w.rounds * roundDuration(w.items) + (w.rounds - 1) * w.roundRest;
}

export interface StructurePlan {
  exerciseCount: number;
  rounds: number;
  estimatedSec: number;
}

export interface PlanInput {
  targetSec: number;
  /** Durée d'un round contenant n « unités » (exercices, ou paires A+B en alternance). */
  roundDurationFor: (n: number) => number;
  roundRest: number;
  nMin: number;
  nMax: number;
  maxRounds?: number;
}

function idealRounds(targetMin: number): number {
  if (targetMin <= 7) return 2;
  if (targetMin <= 15) return 3;
  if (targetMin <= 30) return 4;
  if (targetMin <= 45) return 5;
  return 6;
}

function idealCount(targetMin: number): number {
  if (targetMin <= 7) return 5;
  if (targetMin <= 12) return 6;
  return 7;
}

/**
 * Choisit le couple (nombre d'exercices, nombre de rounds) le plus pertinent.
 * La durée cible est indicative : on accepte de la dépasser légèrement (≈ +10 %),
 * on évite de rester nettement en dessous, et on privilégie une structure de circuit naturelle.
 */
export function planStructure(input: PlanInput): StructurePlan {
  const { targetSec, roundDurationFor, roundRest } = input;
  const targetMin = targetSec / 60;
  const maxRounds = input.maxRounds ?? 12;
  const nMin = Math.max(1, Math.min(input.nMin, input.nMax));
  const nMax = Math.max(nMin, input.nMax);
  const iR = idealRounds(targetMin);
  const iN = Math.min(idealCount(targetMin), nMax);

  let best: StructurePlan | null = null;
  let bestCost = Infinity;
  for (let n = nMin; n <= nMax; n++) {
    const rd = roundDurationFor(n);
    for (let r = 1; r <= maxRounds; r++) {
      const d = r * rd + (r - 1) * roundRest;
      const ratio = d / targetSec;
      let cost = 0;
      if (ratio < 0.95) cost += 0.5 + (0.95 - ratio) * 20;
      else if (ratio < 1) cost += (1 - ratio) * 4;
      else cost += (ratio - 1) * 1 + Math.max(0, ratio - 1.1) * 10;
      cost += Math.abs(r - iR) * 0.12 + Math.abs(n - iN) * 0.08;
      if (r === 1 && targetMin > 6) cost += 0.4;
      if (cost < bestCost) {
        bestCost = cost;
        best = { exerciseCount: n, rounds: r, estimatedSec: d };
      }
      if (ratio > 1.6) break;
    }
  }
  return best!;
}

export function formatDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  if (m === 0) return `${r} s`;
  return r === 0 ? `${m} min` : `${m} min ${String(r).padStart(2, "0")}`;
}
