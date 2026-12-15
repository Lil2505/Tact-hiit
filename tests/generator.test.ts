import { describe, expect, it } from "vitest";
import { MUSCLE_ZONE } from "@/data/taxonomy";
import { eligiblePool, generateWorkout, workoutDuration, evaluateCircuit, familyOf, INTENSITY_PROFILES, SESSION_TYPE_PROFILES } from "@/generator";
import type { Exercise, Intensity } from "@/types/domain";
import { byId, gen, genResult, LIB, mains, mean, params, seeds } from "./helpers/fixtures";

describe("Contraintes obligatoires", () => {
  it("ne sélectionne que des exercices dont tout le matériel est disponible", () => {
    const combos = [["poids_du_corps"], ["poids_du_corps", "corde"], ["poids_du_corps", "halteres"], ["kettlebell", "poids_du_corps", "banc"], ["poids_du_corps", "elastiques"]];
    for (const equipment of combos) {
      for (const seed of seeds(15)) {
        const w = gen({ equipment, seed });
        for (const it of w.items) {
          expect(it.snapshot.equipment.every((e) => equipment.includes(e)), `${it.snapshot.name} avec ${equipment}`).toBe(true);
        }
      }
    }
  });

  it("n'utilise jamais un exercice exclu par l'utilisateur", () => {
    const excluded = ["burpees", "mountain-climbers", "squats", "pompes", "jumping-jacks"];
    for (const seed of seeds(30)) {
      const w = gen({ excludedExerciseIds: excluded, seed });
      expect(w.items.some((i) => excluded.includes(i.exerciseId))).toBe(false);
    }
  });

  it("n'utilise jamais un exercice désactivé dans la bibliothèque", () => {
    const lib = LIB.map((e) => (e.category === "cardio" ? { ...e, active: false } : e));
    for (const seed of seeds(20)) {
      const w = gen({ sessionType: "cardio", seed }, lib);
      expect(w.items.every((i) => i.snapshot.category !== "cardio")).toBe(true);
    }
  });

  it("n'utilise pas les exercices de mobilité dans un circuit HIIT", () => {
    for (const seed of seeds(20)) {
      expect(gen({ sessionType: "libre", seed }).items.some((i) => i.snapshot.category === "mobilite")).toBe(false);
    }
  });

  it("explique pourquoi un circuit est impossible et propose des ajustements", () => {
    const r = genResult({ sessionType: "haut_du_corps", equipment: ["corde"] });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.error.reasons.length).toBeGreaterThan(0);
    expect(r.error.reasons[0]).toMatch(/Haut du corps/);
    const labels = r.error.suggestions.map((s) => s.label).join(" | ");
    expect(labels).toMatch(/Poids du corps/);
    // Appliquer la première suggestion doit rendre la génération possible.
    const fixed = generateWorkout({ ...params({ sessionType: "haut_du_corps", equipment: ["corde"] }), ...r.error.suggestions[0].patch }, { library: LIB });
    expect(fixed.ok).toBe(true);
  });

  it("signale les exercices exclus quand ils rendent la génération impossible", () => {
    // Exclut tout ce qui est compatible sauf deux exercices : il en faut trois.
    const eligible = eligiblePool(params({ sessionType: "abdos" }), LIB).map((e) => e.id);
    const r = genResult({ sessionType: "abdos", excludedExerciseIds: eligible.slice(2) });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.suggestions.some((s) => s.patch.excludedExerciseIds?.length === 0)).toBe(true);
  });
});

describe("Répétitions et diversité", () => {
  it("n'utilise pas deux fois le même exercice dans un round quand la bibliothèque le permet", () => {
    for (const sessionType of ["full_body", "cardio", "renforcement", "bas_du_corps", "abdos", "libre"] as const) {
      for (const seed of seeds(10)) {
        const ids = gen({ sessionType, seed, durationMin: 45 }).items.map((i) => i.exerciseId);
        expect(new Set(ids).size, `${sessionType} seed ${seed}`).toBe(ids.length);
      }
    }
  });

  it("limite les variantes d'une même famille dans un circuit full body", () => {
    for (const seed of seeds(20)) {
      const fams = gen({ seed }).items.map((i) => familyOf(i.snapshot));
      const counts = Object.values(fams.reduce<Record<string, number>>((a, f) => ((a[f] = (a[f] ?? 0) + 1), a), {}));
      expect(Math.max(...counts)).toBeLessThanOrEqual(2);
    }
  });

  it("autorise la répétition (avec avertissement) si la bibliothèque est trop restreinte", () => {
    const lib = LIB.filter((e) => ["squats", "fentes-alternees", "pont-fessier"].includes(e.id));
    const r = generateWorkout(params({ sessionType: "bas_du_corps", durationMin: 30 }), { library: lib });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.workout.items.length).toBeGreaterThanOrEqual(3);
  });
});

describe("Reproductibilité et variété", () => {
  it("produit exactement le même circuit pour une même graine", () => {
    const a = gen({ seed: 123 });
    const b = gen({ seed: 123 });
    expect(a.items.map((i) => [i.exerciseId, i.work, i.rest])).toEqual(b.items.map((i) => [i.exerciseId, i.work, i.rest]));
    expect(a.rounds).toBe(b.rounds);
  });

  it("produit des circuits différents pour une même configuration sans graine fixe", () => {
    const circuits = new Set(seeds(12).map((seed) => gen({ seed }).items.map((i) => i.exerciseId).join(",")));
    expect(circuits.size).toBeGreaterThanOrEqual(10);
  });

  it("renvoie la graine utilisée quand aucune n'est fournie", () => {
    const r = generateWorkout(params({ seed: undefined }), { library: LIB });
    expect(r.ok && typeof r.seed === "number").toBe(true);
    if (r.ok) {
      const again = generateWorkout(params({ seed: r.seed }), { library: LIB });
      expect(again.ok && again.workout.items.map((i) => i.exerciseId)).toEqual(r.workout.items.map((i) => i.exerciseId));
    }
  });
});

describe("Prise en compte de l'intensité", () => {
  const avgOf = (intensity: Intensity, key: "cardio" | "difficulty" | "impact") =>
    mean(seeds(30).map((seed) => mean(gen({ intensity, seed }).items.map((i) => i.snapshot[key]))));

  it("augmente la sollicitation cardio et la difficulté avec l'intensité", () => {
    const [m, s, i] = (["moderee", "soutenue", "intense"] as Intensity[]).map((x) => avgOf(x, "cardio"));
    expect(s).toBeGreaterThan(m);
    expect(i).toBeGreaterThan(s);
    const [dm, , di] = (["moderee", "soutenue", "intense"] as Intensity[]).map((x) => avgOf(x, "difficulty"));
    expect(di - dm).toBeGreaterThan(0.5);
  });

  it("garde un impact moyen plus faible en intensité modérée", () => {
    expect(avgOf("moderee", "impact")).toBeLessThan(avgOf("intense", "impact"));
  });

  it("ne rend pas les circuits artificiellement faciles pour un public aguerri", () => {
    for (const seed of seeds(20)) {
      const w = gen({ intensity: "intense", seed });
      const trivial = w.items.filter((i) => i.snapshot.difficulty === 1 && i.snapshot.cardio <= 2);
      expect(trivial.length).toBe(0);
      expect(mean(w.items.map((i) => i.snapshot.difficulty))).toBeGreaterThanOrEqual(2.8);
    }
  });

  it("applique le format d'intervalle par défaut de l'intensité, ou celui demandé", () => {
    const auto = gen({ intensity: "intense" });
    expect(auto.items.every((i) => i.work === INTENSITY_PROFILES.intense.defaultInterval.work)).toBe(true);
    const custom = gen({ interval: { work: 20, rest: 10 } });
    expect(custom.items.every((i) => i.work === 20 && i.rest === 10)).toBe(true);
  });
});

describe("Pondérations musculaires et enchaînements (préférences, pas interdictions)", () => {
  const sharedPairs = (intensity: Intensity) =>
    mean(
      seeds(40).map((seed) => {
        const r = generateWorkout(params({ intensity, seed }), { library: LIB });
        return r.ok ? r.analysis.metrics.sharedPrimaryPairs / (r.workout.items.length - 1) : 1;
      }),
    );

  it("alterne davantage les groupes musculaires en modérée qu'en intense", () => {
    expect(sharedPairs("moderee")).toBeLessThan(sharedPairs("intense"));
  });

  it("autorise volontairement deux exercices cardio intenses consécutifs en séance cardio intense", () => {
    const pairs = seeds(20).map((seed) => {
      const r = generateWorkout(params({ sessionType: "cardio", intensity: "intense", seed, equipment: ["poids_du_corps", "corde"] }), { library: LIB });
      return r.ok ? r.analysis.metrics.highCardioPairs : 0;
    });
    expect(mean(pairs)).toBeGreaterThanOrEqual(2);
  });

  it("limite les enchaînements très cardio en intensité modérée", () => {
    const pairs = seeds(30).map((seed) => {
      const r = generateWorkout(params({ intensity: "moderee", seed }), { library: LIB });
      return r.ok ? r.analysis.metrics.highCardioPairs : 9;
    });
    expect(mean(pairs)).toBeLessThan(1);
  });

  it("conserve plusieurs exercices sur les mêmes muscles dans une séance bas du corps", () => {
    const pairs = seeds(20).map((seed) => {
      const r = generateWorkout(params({ sessionType: "bas_du_corps", seed }), { library: LIB });
      return r.ok ? r.analysis.metrics.sharedPrimaryPairs : 0;
    });
    expect(mean(pairs)).toBeGreaterThanOrEqual(2);
  });

  it("n'enchaîne jamais trois exercices à fort impact, même en intense", () => {
    for (const intensity of ["moderee", "soutenue", "intense"] as Intensity[]) {
      for (const sessionType of ["full_body", "cardio", "bas_du_corps"] as const) {
        for (const seed of seeds(15)) {
          const imp = gen({ intensity, sessionType, seed, durationMin: 30 }).items.map((i) => i.snapshot.impact);
          for (let k = 2; k < imp.length; k++) {
            expect(imp[k] >= 4 && imp[k - 1] >= 4 && imp[k - 2] >= 4, `${intensity}/${sessionType}/${seed}`).toBe(false);
          }
        }
      }
    }
  });

  it("le scoring évalue l'ensemble du circuit : un circuit monotone est moins bien noté qu'un circuit varié", () => {
    const ctx = {
      intensity: INTENSITY_PROFILES.moderee,
      type: SESSION_TYPE_PROFILES.full_body,
      targets: { cardio: 2.8, difficulty: 2.4, fatigue: 2.5 },
      isCardioType: false,
      alternation: false,
    };
    const seq = (ids: string[]) => ids.map((id) => ({ ex: byId(id), role: "main" as const }));
    const monotone = evaluateCircuit(seq(["squats", "squats-sautes", "fentes-alternees", "fentes-sautees", "squat-sumo", "chaise"]), ctx);
    const varied = evaluateCircuit(seq(["squats", "pompes", "mountain-climbers", "fentes-alternees", "gainage", "jumping-jacks"]), ctx);
    expect(varied.score).toBeGreaterThan(monotone.score);
  });
});

describe("Cohérence avec le type de séance", () => {
  const zoneShare = (items: { snapshot: Exercise | { primaryMuscles: Exercise["primaryMuscles"] } }[], zone: "bas" | "haut" | "tronc") =>
    mean(items.map((i) => i.snapshot.primaryMuscles.filter((m) => MUSCLE_ZONE[m] === zone).length / Math.max(1, i.snapshot.primaryMuscles.length)));

  it("bas du corps : jamais d'exercice haut du corps, majorité de muscles des jambes", () => {
    for (const seed of seeds(20)) {
      const w = gen({ sessionType: "bas_du_corps", seed, equipment: ["poids_du_corps", "halteres"] });
      expect(w.items.some((i) => i.snapshot.category === "haut_du_corps")).toBe(false);
      expect(zoneShare(w.items, "bas")).toBeGreaterThan(0.6);
    }
  });

  it("haut du corps : jamais d'exercice bas du corps", () => {
    for (const seed of seeds(20)) {
      const w = gen({ sessionType: "haut_du_corps", seed, equipment: ["poids_du_corps", "halteres", "elastiques"] });
      expect(w.items.some((i) => i.snapshot.category === "bas_du_corps")).toBe(false);
      expect(zoneShare(w.items, "haut")).toBeGreaterThan(0.5);
    }
  });

  it("cardio : forte dominante cardiovasculaire", () => {
    for (const seed of seeds(20)) {
      const w = gen({ sessionType: "cardio", seed });
      expect(mean(w.items.map((i) => i.snapshot.cardio))).toBeGreaterThanOrEqual(3.5);
    }
  });

  it("abdominaux : majorité d'exercices ciblant le tronc", () => {
    for (const seed of seeds(20)) {
      expect(zoneShare(gen({ sessionType: "abdos", seed }).items, "tronc")).toBeGreaterThan(0.5);
    }
  });

  it("full body : sollicite le bas, le haut du corps et le tronc", () => {
    for (const seed of seeds(20)) {
      const zones = new Set(gen({ seed }).items.flatMap((i) => i.snapshot.primaryMuscles.map((m) => MUSCLE_ZONE[m])));
      expect([...zones].sort()).toEqual(["bas", "haut", "tronc"]);
    }
  });
});

describe("Mode alternance", () => {
  const alt = { exerciseId: "corde-a-sauter", aDuration: 30, bDuration: 30, rest: 0 };

  it("construit une structure A / B / A / B avec l'exercice récurrent", () => {
    const w = gen({ alternation: alt, equipment: ["poids_du_corps", "corde"] });
    expect(w.structure).toBe("alternance");
    w.items.forEach((it, i) => {
      if (i % 2 === 0) {
        expect(it.role).toBe("alternate");
        expect(it.exerciseId).toBe("corde-a-sauter");
        expect(it.work).toBe(30);
      } else {
        expect(it.role).toBe("main");
        expect(it.exerciseId).not.toBe("corde-a-sauter");
      }
    });
  });

  it("ne traite pas l'exercice A comme un repos : il compte dans la durée et dans le circuit", () => {
    const w = gen({ alternation: { ...alt, aDuration: 20, bDuration: 40, rest: 10 }, equipment: ["poids_du_corps", "corde"] });
    const a = w.items.filter((i) => i.role === "alternate");
    expect(a.length).toBe(mains(w).length);
    expect(a.every((i) => i.work === 20 && i.rest === 10)).toBe(true);
    expect(mains(w).every((i) => i.work === 40)).toBe(true);
    expect(workoutDuration(w)).toBeGreaterThan(w.rounds * mains(w).length * 40);
  });

  it("ne choisit jamais A ni une variante de A comme exercice B", () => {
    for (const seed of seeds(20)) {
      const w = gen({ alternation: alt, equipment: ["poids_du_corps", "corde"], seed });
      expect(mains(w).some((i) => familyOf(i.snapshot) === "corde-a-sauter")).toBe(false);
    }
  });

  it("fonctionne avec un autre exercice récurrent que la corde", () => {
    const w = gen({ alternation: { ...alt, exerciseId: "burpees" }, sessionType: "renforcement" });
    expect(w.items.filter((i) => i.role === "alternate").every((i) => i.exerciseId === "burpees")).toBe(true);
    expect(mains(w).some((i) => familyOf(i.snapshot) === "burpees")).toBe(false);
  });

  it("refuse l'alternance si le matériel de A est absent, avec une suggestion", () => {
    const r = genResult({ alternation: alt, equipment: ["poids_du_corps"] });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.error.reasons[0]).toMatch(/Corde/);
      expect(r.error.suggestions[0].patch.equipment).toContain("corde");
    }
  });

  it("en modérée, privilégie des exercices B peu cardio entre deux séquences de corde", () => {
    const moderate = mean(seeds(20).map((seed) => mean(mains(gen({ alternation: alt, intensity: "moderee", equipment: ["poids_du_corps", "corde"], seed })).map((i) => i.snapshot.cardio))));
    const intense = mean(seeds(20).map((seed) => mean(mains(gen({ alternation: alt, intensity: "intense", equipment: ["poids_du_corps", "corde"], seed })).map((i) => i.snapshot.cardio))));
    expect(moderate).toBeLessThan(intense);
  });
});

describe("Exercices personnalisés", () => {
  it("sont utilisés par le générateur exactement comme les exercices natifs", () => {
    const custom: Exercise = {
      ...byId("burpees"),
      id: "perso-burpee-lateral",
      name: "Burpee latéral",
      variantOf: undefined,
      equipment: ["custom:medecine-ball"],
      source: "custom",
    };
    const lib = [...LIB, custom];
    const used = seeds(40).some((seed) =>
      gen({ seed, equipment: ["poids_du_corps", "custom:medecine-ball"], sessionType: "cardio", intensity: "intense" }, lib).items.some((i) => i.exerciseId === custom.id),
    );
    expect(used).toBe(true);
    // …et respectent la contrainte de matériel.
    const without = seeds(20).some((seed) => gen({ seed, sessionType: "cardio" }, lib).items.some((i) => i.exerciseId === custom.id));
    expect(without).toBe(false);
  });
});

describe("Modifications manuelles préservées à la régénération", () => {
  it("conserve les éléments verrouillés à leur position, ainsi que les rounds et la récupération", () => {
    const w = gen({ seed: 5 });
    w.items[1] = { ...w.items[1], exerciseId: "dips", snapshot: { ...w.items[1].snapshot, id: "dips", name: "Dips" }, locked: true };
    w.items[3] = { ...w.items[3], locked: true, work: 50, customTiming: true };
    const custom = { ...w, rounds: 6, roundRest: 90 };
    const r = generateWorkout(params({ seed: 999 }), { library: LIB, preserve: custom });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const n = r.workout;
    expect(n.items.length).toBe(custom.items.length);
    expect(n.rounds).toBe(6);
    expect(n.roundRest).toBe(90);
    expect(n.items[1]).toEqual(custom.items[1]);
    expect(n.items[3]).toEqual(custom.items[3]);
    // Les éléments non verrouillés sont régénérés, et un exercice verrouillé n'est pas dupliqué ailleurs.
    const others = n.items.filter((_, i) => i !== 1 && i !== 3).map((i) => i.exerciseId);
    expect(others).not.toContain("dips");
    expect(others).not.toContain(custom.items[3].exerciseId);
  });
});
