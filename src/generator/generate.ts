import {
  CATEGORY_LABEL,
  INTENSITY_LABEL,
  NATIVE_EQUIPMENT,
  SESSION_TYPE_LABEL,
} from "@/data/taxonomy";
import type {
  Exercise,
  ExerciseSnapshot,
  GeneratorParams,
  IntervalFormat,
  ItemRole,
  Workout,
  WorkoutItem,
} from "@/types/domain";
import { planStructure, workoutDuration } from "./duration";
import { INTENSITY_PROFILES, MIN_TYPE_FIT, SESSION_TYPE_PROFILES } from "./profiles";
import { createRng, randomSeed, softmaxPick, type Rng } from "./rng";
import {
  evaluateCircuit,
  familyOf,
  scoreStep,
  typeFit,
  type CircuitAnalysis,
  type ScoringContext,
  type SeqEntry,
} from "./scoring";

export interface Suggestion {
  label: string;
  patch: Partial<GeneratorParams>;
}

export interface GenerationError {
  message: string;
  reasons: string[];
  suggestions: Suggestion[];
}

export type GenerateResult =
  | { ok: true; workout: Workout; analysis: CircuitAnalysis; warnings: string[]; seed: number }
  | { ok: false; error: GenerationError };

export interface GenerateOptions {
  library: Exercise[];
  /**
   * Séance existante à régénérer : les éléments verrouillés (modifiés à la main) sont conservés
   * à leur position, ainsi que le nombre d'exercices, de rounds et la récupération.
   */
  preserve?: Pick<Workout, "items" | "rounds" | "roundRest">;
  /** Nombre de circuits candidats construits ; le meilleur est retenu. */
  attempts?: number;
  now?: Date;
  equipmentLabels?: Record<string, string>;
}

const MIN_POOL_CIRCUIT = 3;
const MIN_POOL_ALTERNATION = 2;

export function toSnapshot(ex: Exercise): ExerciseSnapshot {
  return {
    id: ex.id,
    name: ex.name,
    description: ex.description,
    category: ex.category,
    primaryMuscles: [...ex.primaryMuscles],
    secondaryMuscles: [...ex.secondaryMuscles],
    cardio: ex.cardio,
    impact: ex.impact,
    difficulty: ex.difficulty,
    fatigue: ex.fatigue,
    equipment: [...ex.equipment],
    pattern: ex.pattern,
    variantOf: ex.variantOf,
    source: ex.source,
  };
}

export function snapshotToExercise(s: ExerciseSnapshot): Exercise {
  return { ...s, active: true };
}

/** Contraintes obligatoires (les seules véritables interdictions). */
export function isAvailable(ex: Exercise, params: Pick<GeneratorParams, "equipment" | "excludedExerciseIds">): boolean {
  return (
    ex.active &&
    ex.equipment.every((e) => params.equipment.includes(e)) &&
    !params.excludedExerciseIds.includes(ex.id)
  );
}

export function buildContext(params: GeneratorParams): ScoringContext {
  const ip = INTENSITY_PROFILES[params.intensity];
  const tp = SESSION_TYPE_PROFILES[params.sessionType];
  return {
    intensity: ip,
    type: tp,
    targets: {
      cardio: ip.target.cardio + (tp.targetShift?.cardio ?? 0),
      difficulty: ip.target.difficulty,
      fatigue: ip.target.fatigue + (tp.targetShift?.fatigue ?? 0),
    },
    isCardioType: params.sessionType === "cardio",
    alternation: !!params.alternation,
  };
}

/** Exercices sélectionnables par le générateur pour ces paramètres. */
export function eligiblePool(params: GeneratorParams, library: Exercise[]): Exercise[] {
  const tp = SESSION_TYPE_PROFILES[params.sessionType];
  const a = params.alternation ? library.find((e) => e.id === params.alternation!.exerciseId) : undefined;
  return library.filter(
    (e) =>
      isAvailable(e, params) &&
      e.category !== "mobilite" &&
      typeFit(e, tp) >= MIN_TYPE_FIT &&
      // Structure d'alternance : un exercice B ne peut pas être A ni une variante de A.
      (!a || (e.id !== a.id && familyOf(e) !== familyOf(a))),
  );
}

export function resolveInterval(params: GeneratorParams): IntervalFormat {
  return params.interval ?? INTENSITY_PROFILES[params.intensity].defaultInterval;
}

function equipmentLabel(id: string, labels?: Record<string, string>): string {
  return labels?.[id] ?? NATIVE_EQUIPMENT.find((e) => e.id === id)?.label ?? id;
}

function buildSuggestions(params: GeneratorParams, library: Exercise[], min: number, labels?: Record<string, string>): Suggestion[] {
  const out: Suggestion[] = [];
  const current = eligiblePool(params, library).length;
  const allEquipment = [...new Set(library.flatMap((e) => e.equipment))];
  const gains = allEquipment
    .filter((eq) => !params.equipment.includes(eq))
    .map((eq) => ({ eq, count: eligiblePool({ ...params, equipment: [...params.equipment, eq] }, library).length }))
    .filter((g) => g.count > current)
    .sort((a, b) => b.count - a.count);
  for (const g of gains.slice(0, 2)) {
    out.push({
      label: `Ajouter « ${equipmentLabel(g.eq, labels)} » (${g.count} exercices possibles)`,
      patch: { equipment: [...params.equipment, g.eq] },
    });
  }
  if (params.sessionType !== "libre") {
    const libre = eligiblePool({ ...params, sessionType: "libre" }, library).length;
    if (libre >= min) out.push({ label: `Passer en séance « Libre » (${libre} exercices possibles)`, patch: { sessionType: "libre" } });
  }
  if (params.excludedExerciseIds.length > 0) {
    out.push({ label: "Réautoriser les exercices exclus", patch: { excludedExerciseIds: [] } });
  }
  if (params.alternation) {
    out.push({ label: "Désactiver le mode alternance", patch: { alternation: null } });
  }
  return out;
}

interface Slot {
  role: ItemRole;
  fixed?: { entry: SeqEntry; item: WorkoutItem };
  timing?: { work: number; rest: number; customTiming?: boolean };
}

function defaultName(params: GeneratorParams, estimatedSec: number, a?: Exercise): string {
  const min = Math.round(estimatedSec / 60);
  if (a) return `Alternance ${a.name.toLowerCase()} · ${min} min`;
  return `${SESSION_TYPE_LABEL[params.sessionType]} ${INTENSITY_LABEL[params.intensity].toLowerCase()} · ${min} min`;
}

function buildRound(slots: Slot[], pool: Exercise[], a: Exercise | undefined, ctx: ScoringContext, rng: Rng): SeqEntry[] {
  const seq: SeqEntry[] = [];
  const lockedIds = new Set(slots.filter((s) => s.fixed && s.role === "main").map((s) => s.fixed!.entry.ex.id));
  for (const slot of slots) {
    if (slot.fixed) {
      seq.push(slot.fixed.entry);
      continue;
    }
    if (slot.role === "alternate" && a) {
      seq.push({ ex: a, role: "alternate" });
      continue;
    }
    const used = new Set([...lockedIds, ...seq.filter((s) => s.role === "main").map((s) => s.ex.id)]);
    let candidates = pool.filter((e) => !used.has(e.id));
    // Bibliothèque trop restreinte : on autorise la répétition (pénalisée par le scoring).
    if (candidates.length === 0) candidates = pool;
    const scores = candidates.map((c) => scoreStep(seq, { ex: c, role: "main" }, ctx).total);
    const pick = softmaxPick(rng, candidates, scores, ctx.intensity.temperature);
    seq.push({ ex: pick, role: "main" });
  }
  return seq;
}

/**
 * Point d'entrée du moteur.
 * Déterministe pour une graine donnée ; sans graine, une graine aléatoire est tirée puis renvoyée.
 */
export function generateWorkout(params: GeneratorParams, options: GenerateOptions): GenerateResult {
  const { library } = options;
  const seed = params.seed ?? randomSeed();
  const rng = createRng(seed);
  const ctx = buildContext(params);
  const ip = ctx.intensity;
  const interval = resolveInterval(params);

  // Exercice A récurrent (mode alternance).
  let a: Exercise | undefined;
  if (params.alternation) {
    a = library.find((e) => e.id === params.alternation!.exerciseId);
    const reasons: string[] = [];
    if (!a) reasons.push("L'exercice récurrent choisi n'existe plus dans la bibliothèque.");
    else if (!a.active) reasons.push(`« ${a.name} » est désactivé dans la bibliothèque.`);
    else {
      const missing = a.equipment.filter((e) => !params.equipment.includes(e));
      if (missing.length > 0) {
        reasons.push(`« ${a.name} » nécessite : ${missing.map((m) => equipmentLabel(m, options.equipmentLabels)).join(", ")}.`);
      }
    }
    if (reasons.length > 0) {
      const suggestions: Suggestion[] = [];
      if (a && a.active) {
        suggestions.push({
          label: `Ajouter le matériel requis pour « ${a.name} »`,
          patch: { equipment: [...new Set([...params.equipment, ...a.equipment])] },
        });
      }
      suggestions.push({ label: "Désactiver le mode alternance", patch: { alternation: null } });
      return { ok: false, error: { message: "Impossible de construire l'alternance demandée.", reasons, suggestions } };
    }
  }

  const pool = eligiblePool(params, library);
  const minPool = params.alternation ? MIN_POOL_ALTERNATION : MIN_POOL_CIRCUIT;
  if (pool.length < minPool) {
    const equip = params.equipment.map((e) => equipmentLabel(e, options.equipmentLabels)).join(", ") || "aucun";
    const reasons = [
      `Seulement ${pool.length} exercice${pool.length > 1 ? "s" : ""} compatible${pool.length > 1 ? "s" : ""} avec le type « ${SESSION_TYPE_LABEL[params.sessionType]} » et le matériel sélectionné (${equip}).`,
      `Il en faut au moins ${minPool} pour construire un circuit cohérent.`,
    ];
    if (params.excludedExerciseIds.length > 0) {
      reasons.push(`${params.excludedExerciseIds.length} exercice(s) sont exclus dans vos préférences.`);
    }
    return {
      ok: false,
      error: {
        message: "Pas assez d'exercices disponibles pour ces paramètres.",
        reasons,
        suggestions: buildSuggestions(params, library, minPool, options.equipmentLabels),
      },
    };
  }

  // ── Structure : nombre d'exercices et de rounds ──
  let slots: Slot[];
  let rounds: number;
  let roundRest: number;
  const alt = params.alternation;

  if (options.preserve && options.preserve.items.length > 0) {
    rounds = options.preserve.rounds;
    roundRest = options.preserve.roundRest;
    slots = options.preserve.items.map((item) => {
      const timing = { work: item.work, rest: item.rest, customTiming: item.customTiming };
      if (!item.locked) return { role: item.role, timing };
      const ex = library.find((e) => e.id === item.exerciseId) ?? snapshotToExercise(item.snapshot);
      return { role: item.role, timing, fixed: { entry: { ex, role: item.role }, item } };
    });
  } else {
    roundRest = ip.roundRest;
    const targetSec = Math.max(60, params.durationMin * 60);
    const targetMin = params.durationMin;
    if (alt) {
      const plan = planStructure({
        targetSec,
        roundDurationFor: (n) => n * (alt.aDuration + alt.bDuration) + (2 * n - 1) * alt.rest,
        roundRest,
        nMin: Math.min(2, pool.length),
        nMax: Math.min(8, pool.length),
      });
      rounds = plan.rounds;
      slots = [];
      for (let i = 0; i < plan.exerciseCount; i++) {
        slots.push({ role: "alternate", timing: { work: alt.aDuration, rest: alt.rest } });
        slots.push({ role: "main", timing: { work: alt.bDuration, rest: alt.rest } });
      }
    } else {
      const nMax = Math.min(12, pool.length);
      const plan = planStructure({
        targetSec,
        roundDurationFor: (n) => n * interval.work + (n - 1) * interval.rest,
        roundRest,
        nMin: Math.min(targetMin <= 6 ? 3 : 4, nMax),
        nMax,
      });
      rounds = plan.rounds;
      slots = Array.from({ length: plan.exerciseCount }, () => ({
        role: "main" as const,
        timing: { work: interval.work, rest: interval.rest },
      }));
    }
  }

  // ── Construction : plusieurs circuits candidats, on garde le mieux évalué ──
  const attempts = options.attempts ?? 24;
  let best: { seq: SeqEntry[]; analysis: CircuitAnalysis } | null = null;
  for (let k = 0; k < attempts; k++) {
    const seq = buildRound(slots, pool, a, ctx, rng);
    const analysis = evaluateCircuit(seq, ctx);
    if (!best || analysis.score > best.analysis.score) best = { seq, analysis };
  }
  const { seq, analysis } = best!;

  const uidBase = seed.toString(36);
  const items: WorkoutItem[] = seq.map((entry, i) => {
    const slot = slots[i];
    if (slot.fixed) return slot.fixed.item;
    return {
      uid: `${uidBase}-${i}-${rng.int(1e6).toString(36)}`,
      exerciseId: entry.ex.id,
      snapshot: toSnapshot(entry.ex),
      work: slot.timing!.work,
      rest: slot.timing!.rest,
      role: entry.role,
      ...(slot.timing?.customTiming ? { customTiming: true } : {}),
    };
  });

  const estimatedSec = workoutDuration({ items, rounds, roundRest });
  const now = (options.now ?? new Date()).toISOString();
  const workout: Workout = {
    id: `w-${uidBase}-${rng.int(1e9).toString(36)}`,
    name: defaultName(params, estimatedSec, a),
    createdAt: now,
    updatedAt: now,
    favorite: false,
    structure: alt ? "alternance" : "circuit",
    rounds,
    roundRest,
    items,
    params: { ...params, seed },
    seed,
  };

  const warnings: string[] = [];
  if (analysis.metrics.duplicateExercises > 0) {
    warnings.push("Peu d'exercices disponibles : certains exercices reviennent plusieurs fois dans un même round.");
  }
  if (!options.preserve) {
    const ratio = estimatedSec / (params.durationMin * 60);
    if (ratio > 1.15 || ratio < 0.9) {
      warnings.push(
        `Durée estimée ${Math.round(estimatedSec / 60)} min pour ${params.durationMin} min demandées : c'est la structure la plus cohérente avec ce format d'intervalles.`,
      );
    }
  }
  return { ok: true, workout, analysis, warnings, seed };
}

/** Résumé lisible de la répartition (utile pour l'interface). */
export function describeComposition(analysis: CircuitAnalysis): string {
  return Object.entries(analysis.metrics.categoryShare)
    .sort((x, y) => (y[1] ?? 0) - (x[1] ?? 0))
    .map(([k, v]) => `${CATEGORY_LABEL[k as keyof typeof CATEGORY_LABEL]} ${Math.round((v ?? 0) * 100)} %`)
    .join(" · ");
}
