import { toSnapshot } from "@/generator";
import { newId } from "@/lib/ids";
import type { Exercise, ItemRole, Workout, WorkoutItem } from "@/types/domain";

/**
 * Opérations d'édition d'une séance : fonctions pures (immutables).
 * Toute modification manuelle d'un exercice le verrouille (`locked`) : il sera conservé lors d'une régénération.
 * Toute modification manuelle des temps d'un exercice est marquée (`customTiming`) : un changement global
 * d'intervalle ne l'écrase pas sans confirmation explicite.
 */

const touch = (w: Workout, patch: Partial<Workout>): Workout => ({
  ...w,
  ...patch,
  updatedAt: new Date().toISOString(),
});

export function replaceItem(
  w: Workout,
  uid: string,
  exercise: Exercise,
  opts: { keepTiming?: boolean; work?: number; rest?: number } = {},
): Workout {
  const keep = opts.keepTiming ?? true;
  return touch(w, {
    items: w.items.map((it) =>
      it.uid === uid
        ? {
            ...it,
            exerciseId: exercise.id,
            snapshot: toSnapshot(exercise),
            work: keep ? it.work : (opts.work ?? it.work),
            rest: keep ? it.rest : (opts.rest ?? it.rest),
            locked: true,
          }
        : it,
    ),
  });
}

/** Remplace toutes les occurrences de l'exercice récurrent A (mode alternance). */
export function replaceAllAlternates(w: Workout, exercise: Exercise): Workout {
  return touch(w, {
    items: w.items.map((it) =>
      it.role === "alternate"
        ? { ...it, exerciseId: exercise.id, snapshot: toSnapshot(exercise), locked: true }
        : it,
    ),
    params: w.params?.alternation
      ? { ...w.params, alternation: { ...w.params.alternation, exerciseId: exercise.id } }
      : w.params,
  });
}

export function removeItem(w: Workout, uid: string): Workout {
  return touch(w, { items: w.items.filter((it) => it.uid !== uid) });
}

export function addItem(
  w: Workout,
  exercise: Exercise,
  opts: { afterUid?: string; work?: number; rest?: number; role?: ItemRole } = {},
): Workout {
  const ref = opts.afterUid ? w.items.find((i) => i.uid === opts.afterUid) : w.items.findLast((i) => i.role === "main");
  const item: WorkoutItem = {
    uid: newId("it"),
    exerciseId: exercise.id,
    snapshot: toSnapshot(exercise),
    work: opts.work ?? ref?.work ?? 40,
    rest: opts.rest ?? ref?.rest ?? 15,
    role: opts.role ?? "main",
    locked: true,
  };
  const items = [...w.items];
  const idx = opts.afterUid ? items.findIndex((i) => i.uid === opts.afterUid) : -1;
  if (idx >= 0) items.splice(idx + 1, 0, item);
  else items.push(item);
  return touch(w, { items });
}

export function moveItem(w: Workout, uid: string, toIndex: number): Workout {
  const from = w.items.findIndex((i) => i.uid === uid);
  if (from < 0) return w;
  const to = Math.max(0, Math.min(w.items.length - 1, toIndex));
  if (from === to) return w;
  const items = [...w.items];
  const [it] = items.splice(from, 1);
  items.splice(to, 0, { ...it, locked: true });
  return touch(w, { items });
}

export function setItemTiming(w: Workout, uid: string, timing: { work?: number; rest?: number }): Workout {
  return touch(w, {
    items: w.items.map((it) =>
      it.uid === uid
        ? {
            ...it,
            work: clampSec(timing.work ?? it.work, 5),
            rest: clampSec(timing.rest ?? it.rest, 0),
            customTiming: true,
          }
        : it,
    ),
  });
}

export function toggleLock(w: Workout, uid: string): Workout {
  return touch(w, { items: w.items.map((it) => (it.uid === uid ? { ...it, locked: !it.locked } : it)) });
}

/** Nombre d'exercices dont les temps ont été personnalisés (pour demander confirmation). */
export function countCustomTimings(w: Workout, role?: ItemRole): number {
  return w.items.filter((it) => it.customTiming && (!role || it.role === role)).length;
}

/**
 * Applique un intervalle global. Les temps personnalisés ne sont écrasés que si `overrideCustom` est vrai.
 */
export function applyInterval(
  w: Workout,
  timing: { work?: number; rest?: number },
  opts: { role?: ItemRole; overrideCustom?: boolean } = {},
): Workout {
  return touch(w, {
    items: w.items.map((it) => {
      if (opts.role && it.role !== opts.role) return it;
      if (it.customTiming && !opts.overrideCustom) return it;
      return {
        ...it,
        work: clampSec(timing.work ?? it.work, 5),
        rest: clampSec(timing.rest ?? it.rest, 0),
        customTiming: opts.overrideCustom ? false : it.customTiming,
      };
    }),
  });
}

export function setRounds(w: Workout, rounds: number): Workout {
  return touch(w, { rounds: Math.max(1, Math.min(20, Math.round(rounds))) });
}

export function setRoundRest(w: Workout, sec: number): Workout {
  return touch(w, { roundRest: clampSec(sec, 0) });
}

export function rename(w: Workout, name: string): Workout {
  return touch(w, { name: name.trim() || w.name });
}

export function hasManualChanges(w: Workout): boolean {
  return w.items.some((it) => it.locked || it.customTiming);
}

export function lockedCount(w: Workout): number {
  return w.items.filter((it) => it.locked).length;
}

/** Copie indépendante (duplication, import d'un partage) : nouveaux identifiants partout. */
export function cloneWorkout(w: Workout, patch: Partial<Workout> = {}): Workout {
  const now = new Date().toISOString();
  return {
    ...structuredClone(w),
    id: newId("w"),
    createdAt: now,
    updatedAt: now,
    favorite: false,
    items: w.items.map((it) => ({ ...structuredClone(it), uid: newId("it") })),
    ...patch,
  };
}

/** Moyennes d'une séance (affichage). */
export function workoutStats(w: Workout) {
  const main = w.items.filter((i) => i.role === "main");
  const src = main.length ? main : w.items;
  const avg = (k: "cardio" | "impact" | "difficulty") =>
    src.reduce((a, i) => a + i.snapshot[k], 0) / Math.max(1, src.length);
  return {
    exerciseCount: main.length,
    cardio: avg("cardio"),
    impact: avg("impact"),
    difficulty: avg("difficulty"),
  };
}

function clampSec(v: number, min: number): number {
  return Math.max(min, Math.min(600, Math.round(v)));
}
