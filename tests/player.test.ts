import { describe, expect, it } from "vitest";
import {
  buildTimeline,
  elapsedInPhase,
  freeze,
  initialState,
  pause,
  progress,
  remainingMs,
  resume,
  skipBack,
  skipForward,
  start,
  tick,
  totalDurationMs,
} from "@/features/player/engine";
import type { Workout } from "@/types/domain";

const item = (id: string, work: number, rest: number) =>
  ({ uid: id, exerciseId: id, work, rest, role: "main", snapshot: { name: id } }) as unknown as Workout["items"][number];

/** 3 exercices (40/15, 40/15, 40/15) × 2 rounds, récup 60 s, préparation 10 s. */
const workout = { items: [item("a", 40, 15), item("b", 40, 15), item("c", 40, 15)], rounds: 2, roundRest: 60 };
const T = buildTimeline(workout, 10);
const T0 = 1_000_000;
const s = (sec: number) => T0 + sec * 1000;

describe("Chronologie de la séance", () => {
  it("enchaîne préparation, efforts, repos et récupération entre rounds", () => {
    expect(T.map((p) => p.kind)).toEqual([
      "prep",
      "work", "rest", "work", "rest", "work",
      "roundRest",
      "work", "rest", "work", "rest", "work",
    ]);
  });

  it("n'ajoute pas de repos après le dernier exercice ni de récupération après le dernier round", () => {
    expect(T[T.length - 1].kind).toBe("work");
    expect(totalDurationMs(T)).toBe((10 + 2 * (3 * 40 + 2 * 15) + 60) * 1000);
  });

  it("omet les phases de durée nulle (format 60/0)", () => {
    const t = buildTimeline({ items: [item("a", 60, 0), item("b", 60, 0)], rounds: 1, roundRest: 0 }, 0);
    expect(t.map((p) => p.kind)).toEqual(["work", "work"]);
  });
});

describe("Moteur du chronomètre (horodatage réel)", () => {
  it("calcule le temps restant à partir de l'horloge, sans décrémenter de compteur", () => {
    const st = start(T, T0);
    expect(remainingMs(st, T, s(3.2))).toBe(6800);
  });

  it("passe à la phase suivante à la fin d'un intervalle et reporte le surplus", () => {
    const { state, events } = tick(start(T, T0), T, s(10.25));
    expect(state.phaseIndex).toBe(1);
    expect(T[state.phaseIndex].kind).toBe("work");
    expect(elapsedInPhase(state, s(10.25))).toBe(250);
    expect(events).toEqual([{ type: "phase", phaseIndex: 1, phase: T[1] }]);
  });

  it("met en pause et reprend sans perdre ni gagner de temps", () => {
    let st = tick(start(T, T0), T, s(15)).state; // 5 s dans le 1er effort
    st = pause(st, s(15));
    // 10 minutes de pause : rien ne bouge
    expect(tick(st, T, s(615)).state).toBe(st);
    expect(remainingMs(st, T, s(615))).toBe(35_000);
    st = resume(st, s(615));
    expect(remainingMs(st, T, s(620))).toBe(30_000);
  });

  it("gère la fin d'un round et la récupération inter-rounds", () => {
    // fin du round 1 : 10 + 150 = 160 s
    const { state } = tick(start(T, T0), T, s(161));
    expect(T[state.phaseIndex].kind).toBe("roundRest");
    expect(T[state.phaseIndex].round).toBe(2);
    const after = tick(state, T, s(221)).state;
    expect(T[after.phaseIndex]).toMatchObject({ kind: "work", round: 2, itemIndex: 0 });
  });

  it("termine la séance et émet un évènement de fin", () => {
    const end = totalDurationMs(T) / 1000;
    const { state, events } = tick(start(T, T0), T, s(end + 1));
    expect(state.status).toBe("finished");
    expect(events[events.length - 1]).toEqual({ type: "finished" });
    expect(progress(state, T, s(end + 1))).toBe(1);
  });

  it("rattrape correctement le temps après une mise en arrière-plan de l'onglet", () => {
    // Onglet suspendu entre 12 s et 100 s : un seul tick au retour.
    let st = tick(start(T, T0), T, s(12)).state;
    const { state, events } = tick(st, T, s(100));
    st = state;
    // 100 s = prep 10 + a 40 + rest 15 + b 35 → effort b, 5 s restantes
    expect(T[st.phaseIndex]).toMatchObject({ kind: "work", itemIndex: 1 });
    expect(remainingMs(st, T, s(100))).toBe(5000);
    expect(events.filter((e) => e.type === "phase").length).toBe(2);
  });

  it("passer l'exercice va directement à l'effort suivant", () => {
    let st = tick(start(T, T0), T, s(12)).state; // effort a
    st = skipForward(st, T, s(12)).state;
    expect(T[st.phaseIndex]).toMatchObject({ kind: "work", itemIndex: 1 });
    expect(remainingMs(st, T, s(12))).toBe(40_000);
  });

  it("revenir en arrière recommence l'effort en cours, ou revient au précédent", () => {
    let st = tick(start(T, T0), T, s(70)).state; // effort b depuis 5 s
    st = skipBack(st, T, s(70)).state;
    expect(T[st.phaseIndex]).toMatchObject({ kind: "work", itemIndex: 1 });
    expect(remainingMs(st, T, s(70))).toBe(40_000);
    st = skipBack(st, T, s(71)).state; // moins de 3 s : effort précédent
    expect(T[st.phaseIndex]).toMatchObject({ kind: "work", itemIndex: 0 });
  });

  it("les sauts conservent l'état de pause", () => {
    let st = pause(tick(start(T, T0), T, s(12)).state, s(12));
    st = skipForward(st, T, s(20)).state;
    expect(st.status).toBe("paused");
    expect(remainingMs(st, T, s(500))).toBe(40_000);
  });

  it("fige l'état pour une reprise après interruption (rechargement de page)", () => {
    const running = tick(start(T, T0), T, s(30)).state;
    const frozen = freeze(running, s(30));
    expect(frozen.status).toBe("paused");
    const restored = resume(JSON.parse(JSON.stringify(frozen)), s(5000));
    expect(remainingMs(restored, T, s(5000))).toBe(20_000);
  });

  it("ne fait rien tant que la séance n'est pas démarrée", () => {
    const st = initialState();
    expect(tick(st, T, s(100)).state).toBe(st);
    expect(skipForward(st, T, s(1)).state).toBe(st);
  });
});
