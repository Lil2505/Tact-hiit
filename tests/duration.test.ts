import { describe, expect, it } from "vitest";
import { DURATION_PRESETS, INTERVAL_PRESETS } from "@/data/taxonomy";
import { formatDuration, planStructure, roundDuration, workoutDuration } from "@/generator";
import type { Intensity } from "@/types/domain";
import { gen, mains } from "./helpers/fixtures";

describe("Calcul de durée", () => {
  it("ne compte pas de repos après le dernier exercice d'un round", () => {
    expect(roundDuration([{ work: 40, rest: 15 }, { work: 40, rest: 15 }, { work: 40, rest: 15 }])).toBe(40 * 3 + 15 * 2);
  });

  it("compte la récupération entre les rounds, mais pas après le dernier", () => {
    const items = [{ work: 30, rest: 10 }, { work: 30, rest: 10 }];
    expect(workoutDuration({ items: items as never, rounds: 3, roundRest: 60 })).toBe(3 * 70 + 2 * 60);
    expect(workoutDuration({ items: items as never, rounds: 1, roundRest: 60 })).toBe(70);
  });

  it("formate les durées en français", () => {
    expect(formatDuration(1260)).toBe("21 min");
    expect(formatDuration(1305)).toBe("21 min 45");
    expect(formatDuration(45)).toBe("45 s");
  });
});

describe("Planification (nombre d'exercices et de rounds)", () => {
  it("reste proche de la durée demandée : jamais nettement en dessous, léger dépassement accepté", () => {
    for (const d of DURATION_PRESETS) {
      for (const interval of [null, ...INTERVAL_PRESETS]) {
        for (const intensity of ["moderee", "soutenue", "intense"] as Intensity[]) {
          const w = gen({ durationMin: d, interval, intensity, seed: d });
          const ratio = workoutDuration(w) / (d * 60);
          expect(ratio, `${d} min ${interval ? `${interval.work}/${interval.rest}` : "auto"} ${intensity}`).toBeGreaterThanOrEqual(0.95);
          expect(ratio, `${d} min ${interval ? `${interval.work}/${interval.rest}` : "auto"} ${intensity}`).toBeLessThanOrEqual(1.15);
        }
      }
    }
  });

  it("respecte aussi la durée en mode alternance", () => {
    for (const d of DURATION_PRESETS) {
      const w = gen({
        durationMin: d,
        equipment: ["poids_du_corps", "corde"],
        alternation: { exerciseId: "corde-a-sauter", aDuration: 30, bDuration: 30, rest: 0 },
      });
      const ratio = workoutDuration(w) / (d * 60);
      expect(ratio).toBeGreaterThanOrEqual(0.95);
      expect(ratio).toBeLessThanOrEqual(1.15);
    }
  });

  it("choisit plusieurs rounds dès 10 minutes et un nombre d'exercices raisonnable", () => {
    for (const d of [10, 20, 30, 45, 60]) {
      const w = gen({ durationMin: d });
      expect(w.rounds).toBeGreaterThanOrEqual(2);
      expect(mains(w).length).toBeGreaterThanOrEqual(4);
      expect(mains(w).length).toBeLessThanOrEqual(12);
    }
  });

  it("augmente le volume quand la durée augmente", () => {
    const total = (d: number) => {
      const w = gen({ durationMin: d });
      return w.rounds * w.items.length;
    };
    expect(total(10)).toBeLessThan(total(30));
    expect(total(30)).toBeLessThan(total(60));
  });

  it("accepte une durée personnalisée", () => {
    const w = gen({ durationMin: 37 });
    const ratio = workoutDuration(w) / (37 * 60);
    expect(ratio).toBeGreaterThanOrEqual(0.95);
    expect(ratio).toBeLessThanOrEqual(1.15);
  });

  it("planStructure préfère dépasser légèrement plutôt que rester en dessous", () => {
    const plan = planStructure({
      targetSec: 20 * 60,
      roundDurationFor: (n) => n * 45 + (n - 1) * 15,
      roundRest: 45,
      nMin: 4,
      nMax: 10,
    });
    expect(plan.estimatedSec).toBeGreaterThanOrEqual(20 * 60 * 0.95);
  });
});
