import { describe, expect, it } from "vitest";
import { buildContext, createRng, eligiblePool, evaluateCircuit, generateWorkout, workoutDuration, type SeqEntry } from "@/generator";
import type { GeneratorParams } from "@/types/domain";
import { LIB, params, seeds } from "./helpers/fixtures";

/**
 * Scénarios d'usage réalistes. Pour chacun on vérifie la QUALITÉ du circuit, pas seulement son existence :
 *  - durée proche de la cible ;
 *  - aucun doublon, aucune série de trois réceptions lourdes ;
 *  - adéquation au type de séance ;
 *  - le circuit généré est mieux noté que 90 % des circuits aléatoires construits avec le même matériel.
 */
const SCENARIOS: { name: string; p: Partial<GeneratorParams> }[] = [
  { name: "Pause déj' 15 min, poids du corps, modérée", p: { durationMin: 15, intensity: "moderee" } },
  { name: "Full body 30 min soutenue, haltères", p: { durationMin: 30, equipment: ["poids_du_corps", "halteres"] } },
  { name: "Cardio intense 20 min, corde", p: { sessionType: "cardio", intensity: "intense", equipment: ["poids_du_corps", "corde"] } },
  { name: "Renfo 45 min, salle complète", p: { sessionType: "renforcement", durationMin: 45, equipment: ["poids_du_corps", "halteres", "kettlebell", "banc", "elastiques"] } },
  { name: "Jambes intense 25 min, kettlebell", p: { sessionType: "bas_du_corps", intensity: "intense", durationMin: 25, equipment: ["poids_du_corps", "kettlebell"] } },
  { name: "Haut du corps 20 min, élastiques", p: { sessionType: "haut_du_corps", equipment: ["poids_du_corps", "elastiques"] } },
  { name: "Abdos express 10 min", p: { sessionType: "abdos", durationMin: 10, intensity: "intense" } },
  { name: "Tabata 5 min 20/10", p: { durationMin: 5, intensity: "intense", interval: { work: 20, rest: 10 } } },
  { name: "Longue séance 60 min libre", p: { sessionType: "libre", durationMin: 60, equipment: ["poids_du_corps", "halteres", "corde"] } },
  { name: "EMOM-like 60/0 cardio", p: { sessionType: "cardio", interval: { work: 60, rest: 0 }, durationMin: 20 } },
  {
    name: "Alternance corde 30/30, modérée",
    p: { intensity: "moderee", equipment: ["poids_du_corps", "corde"], alternation: { exerciseId: "corde-a-sauter", aDuration: 30, bDuration: 30, rest: 0 } },
  },
  {
    name: "Alternance kettlebell swing, renfo",
    p: { sessionType: "renforcement", equipment: ["poids_du_corps", "kettlebell", "halteres"], alternation: { exerciseId: "kettlebell-swing", aDuration: 20, bDuration: 40, rest: 10 } },
  },
];

function randomBaseline(p: GeneratorParams, length: number, roles: SeqEntry["role"][], seed: number, n = 60): number[] {
  const pool = eligiblePool(p, LIB);
  const a = p.alternation ? LIB.find((e) => e.id === p.alternation!.exerciseId)! : undefined;
  const ctx = buildContext(p);
  const rng = createRng(seed);
  const scores: number[] = [];
  for (let k = 0; k < n; k++) {
    const shuffled = [...pool].sort(() => rng.next() - 0.5);
    let j = 0;
    const seq: SeqEntry[] = roles.slice(0, length).map((role) =>
      role === "alternate" && a ? { ex: a, role } : { ex: shuffled[j++ % shuffled.length], role: "main" },
    );
    scores.push(evaluateCircuit(seq, ctx).score);
  }
  return scores.sort((x, y) => x - y);
}

describe.each(SCENARIOS)("Scénario : $name", ({ p }) => {
  it("produit un circuit de qualité sur plusieurs graines", () => {
    for (const seed of seeds(6)) {
      const fullParams = params({ ...p, seed });
      const r = generateWorkout(fullParams, { library: LIB });
      expect(r.ok, JSON.stringify(!r.ok && r.error)).toBe(true);
      if (!r.ok) return;
      const w = r.workout;
      const m = r.analysis.metrics;

      const ratio = workoutDuration(w) / (fullParams.durationMin * 60);
      expect(ratio).toBeGreaterThanOrEqual(0.95);
      expect(ratio).toBeLessThanOrEqual(1.15);
      expect(m.duplicateExercises).toBe(0);
      expect(m.typeFitAvg).toBeGreaterThanOrEqual(0.6);

      const imp = w.items.map((i) => i.snapshot.impact);
      for (let k = 2; k < imp.length; k++) expect(imp[k] >= 4 && imp[k - 1] >= 4 && imp[k - 2] >= 4).toBe(false);

      const baseline = randomBaseline(fullParams, w.items.length, w.items.map((i) => i.role), seed);
      const p90 = baseline[Math.floor(baseline.length * 0.9)];
      expect(r.analysis.score, `score ${r.analysis.score.toFixed(2)} vs p90 aléatoire ${p90.toFixed(2)}`).toBeGreaterThanOrEqual(p90);
    }
  });
});
