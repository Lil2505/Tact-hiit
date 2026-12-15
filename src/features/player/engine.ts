import type { Workout } from "@/types/domain";

/**
 * Moteur du chronomètre — pur et sans timer interne.
 *
 * Principe : on ne décrémente JAMAIS un compteur à chaque seconde. L'état mémorise l'instant
 * (timestamp) de début de la phase courante ; le temps écoulé est toujours recalculé à partir
 * de l'horloge réelle (`now`). Si le navigateur suspend l'onglet, le prochain `tick(now)`
 * rattrape exactement le temps écoulé et avance d'autant de phases que nécessaire.
 */

export type PhaseKind = "prep" | "work" | "rest" | "roundRest";

export interface Phase {
  kind: PhaseKind;
  durationMs: number;
  /** Index de l'exercice concerné (pour un repos : l'exercice qui suit). */
  itemIndex: number;
  /** Round (1-based). */
  round: number;
  /** Début de la phase depuis le début de la séance (ms). */
  offsetMs: number;
}

export type PlayerStatus = "idle" | "running" | "paused" | "finished";

export interface PlayerState {
  status: PlayerStatus;
  phaseIndex: number;
  /** En cours : timestamp du début (ajusté) de la phase. */
  phaseStartedAt: number | null;
  /** En pause : temps déjà écoulé dans la phase. */
  pausedElapsedMs: number;
}

export type PlayerEvent =
  | { type: "phase"; phaseIndex: number; phase: Phase }
  | { type: "finished" };

export function buildTimeline(
  w: Pick<Workout, "items" | "rounds" | "roundRest">,
  prepSec: number,
): Phase[] {
  const phases: Phase[] = [];
  let offset = 0;
  const push = (p: Omit<Phase, "offsetMs">) => {
    if (p.durationMs <= 0) return;
    phases.push({ ...p, offsetMs: offset });
    offset += p.durationMs;
  };
  if (w.items.length === 0) return phases;
  push({ kind: "prep", durationMs: prepSec * 1000, itemIndex: 0, round: 1 });
  for (let r = 1; r <= w.rounds; r++) {
    w.items.forEach((it, i) => {
      push({ kind: "work", durationMs: it.work * 1000, itemIndex: i, round: r });
      const last = i === w.items.length - 1;
      if (!last) push({ kind: "rest", durationMs: it.rest * 1000, itemIndex: i + 1, round: r });
      else if (r < w.rounds) push({ kind: "roundRest", durationMs: w.roundRest * 1000, itemIndex: 0, round: r + 1 });
    });
  }
  return phases;
}

export function totalDurationMs(timeline: Phase[]): number {
  const last = timeline[timeline.length - 1];
  return last ? last.offsetMs + last.durationMs : 0;
}

export const initialState = (): PlayerState => ({
  status: "idle",
  phaseIndex: 0,
  phaseStartedAt: null,
  pausedElapsedMs: 0,
});

export function start(timeline: Phase[], now: number): PlayerState {
  if (timeline.length === 0) return { ...initialState(), status: "finished" };
  return { status: "running", phaseIndex: 0, phaseStartedAt: now, pausedElapsedMs: 0 };
}

export function elapsedInPhase(s: PlayerState, now: number): number {
  if (s.status === "running" && s.phaseStartedAt !== null) return Math.max(0, now - s.phaseStartedAt);
  return s.pausedElapsedMs;
}

export function remainingMs(s: PlayerState, timeline: Phase[], now: number): number {
  const p = timeline[s.phaseIndex];
  if (!p || s.status === "finished") return 0;
  return Math.max(0, p.durationMs - elapsedInPhase(s, now));
}

/** Progression globale 0 → 1. */
export function progress(s: PlayerState, timeline: Phase[], now: number): number {
  const total = totalDurationMs(timeline);
  if (total === 0 || s.status === "finished") return s.status === "finished" ? 1 : 0;
  const p = timeline[s.phaseIndex];
  return Math.min(1, (p.offsetMs + Math.min(p.durationMs, elapsedInPhase(s, now))) / total);
}

/**
 * Avance l'état jusqu'à `now`. Peut franchir plusieurs phases d'un coup (retour d'arrière-plan).
 * Le surplus de temps est reporté sur la phase suivante : aucune dérive cumulée.
 */
export function tick(s: PlayerState, timeline: Phase[], now: number): { state: PlayerState; events: PlayerEvent[] } {
  if (s.status !== "running" || s.phaseStartedAt === null) return { state: s, events: [] };
  const events: PlayerEvent[] = [];
  let { phaseIndex, phaseStartedAt } = s;
  while (phaseIndex < timeline.length && now - phaseStartedAt >= timeline[phaseIndex].durationMs) {
    phaseStartedAt += timeline[phaseIndex].durationMs;
    phaseIndex++;
    if (phaseIndex < timeline.length) events.push({ type: "phase", phaseIndex, phase: timeline[phaseIndex] });
  }
  if (phaseIndex >= timeline.length) {
    events.push({ type: "finished" });
    return {
      state: { status: "finished", phaseIndex: timeline.length - 1, phaseStartedAt: null, pausedElapsedMs: 0 },
      events,
    };
  }
  if (phaseIndex === s.phaseIndex) return { state: s, events };
  return { state: { ...s, phaseIndex, phaseStartedAt }, events };
}

export function pause(s: PlayerState, now: number): PlayerState {
  if (s.status !== "running") return s;
  return { status: "paused", phaseIndex: s.phaseIndex, phaseStartedAt: null, pausedElapsedMs: elapsedInPhase(s, now) };
}

export function resume(s: PlayerState, now: number): PlayerState {
  if (s.status !== "paused") return s;
  return { status: "running", phaseIndex: s.phaseIndex, phaseStartedAt: now - s.pausedElapsedMs, pausedElapsedMs: 0 };
}

/** Place la lecture au début d'une phase, en conservant l'état lecture / pause. */
export function jumpTo(s: PlayerState, timeline: Phase[], phaseIndex: number, now: number): PlayerState {
  const idx = Math.max(0, Math.min(timeline.length - 1, phaseIndex));
  if (s.status === "paused") return { ...s, phaseIndex: idx, pausedElapsedMs: 0 };
  return { status: "running", phaseIndex: idx, phaseStartedAt: now, pausedElapsedMs: 0 };
}

/** Passer l'exercice : aller directement à l'effort suivant (les repos intermédiaires sont sautés). */
export function skipForward(s: PlayerState, timeline: Phase[], now: number): { state: PlayerState; events: PlayerEvent[] } {
  if (s.status === "finished" || s.status === "idle") return { state: s, events: [] };
  const nextWork = timeline.findIndex((p, i) => i > s.phaseIndex && p.kind === "work");
  if (nextWork < 0) {
    return {
      state: { status: "finished", phaseIndex: timeline.length - 1, phaseStartedAt: null, pausedElapsedMs: 0 },
      events: [{ type: "finished" }],
    };
  }
  const state = jumpTo(s, timeline, nextWork, now);
  return { state, events: [{ type: "phase", phaseIndex: nextWork, phase: timeline[nextWork] }] };
}

/**
 * Revenir en arrière : si l'effort en cours a commencé depuis plus de 3 s, on le recommence ;
 * sinon on revient à l'effort précédent.
 */
export function skipBack(s: PlayerState, timeline: Phase[], now: number): { state: PlayerState; events: PlayerEvent[] } {
  if (s.status === "idle") return { state: s, events: [] };
  const base: PlayerState =
    s.status === "finished" ? { status: "paused", phaseIndex: timeline.length - 1, phaseStartedAt: null, pausedElapsedMs: 0 } : s;
  const current = timeline[base.phaseIndex];
  let target: number;
  if (current?.kind === "work" && elapsedInPhase(base, now) > 3000) {
    target = base.phaseIndex;
  } else {
    target = -1;
    for (let i = base.phaseIndex - 1; i >= 0; i--) {
      if (timeline[i].kind === "work") {
        target = i;
        break;
      }
    }
    if (target < 0) target = 0;
  }
  const state = jumpTo(base, timeline, target, now);
  return { state, events: [{ type: "phase", phaseIndex: target, phase: timeline[target] }] };
}

/** Fige un état (sauvegarde pour reprise après interruption / rechargement de page). */
export function freeze(s: PlayerState, now: number): PlayerState {
  return s.status === "running" ? pause(s, now) : s;
}

/** Indice de l'effort qui suit la phase courante (pour afficher « Ensuite »). */
export function nextWorkPhase(s: PlayerState, timeline: Phase[]): Phase | undefined {
  return timeline.find((p, i) => i > s.phaseIndex && p.kind === "work");
}
