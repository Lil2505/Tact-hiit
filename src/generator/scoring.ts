import { MUSCLE_ZONE } from "@/data/taxonomy";
import type { CategoryId, Exercise, ItemRole, MuscleId } from "@/types/domain";
import type { IntensityProfile, SessionTypeProfile } from "./profiles";

/**
 * Système de scoring : préférences pondérées, jamais d'interdiction rigide.
 *
 * `scoreStep` évalue l'ajout d'un exercice à la suite d'un circuit en cours de construction,
 * en regardant TOUT ce qui précède (et pas seulement l'exercice précédent) : moyennes d'intensité,
 * fatigue accumulée par muscle, répartition des catégories, diversité des mouvements.
 *
 * `evaluateCircuit` rejoue ce scoring sur un circuit complet (y compris la transition fin → début,
 * puisque le circuit se répète) et ajoute des critères globaux.
 */

export interface SeqEntry {
  ex: Exercise;
  role: ItemRole;
}

export interface ScoringContext {
  intensity: IntensityProfile;
  type: SessionTypeProfile;
  targets: { cardio: number; difficulty: number; fatigue: number };
  isCardioType: boolean;
  /** Mode alternance : la composition et la diversité ne portent que sur les exercices B. */
  alternation: boolean;
}

export interface StepBreakdown {
  typeFit: number;
  intensityFit: number;
  muscleRepeat: number;
  cardioFlow: number;
  fatigue: number;
  impact: number;
  diversity: number;
  composition: number;
}

export interface StepScore {
  total: number;
  parts: StepBreakdown;
}

/** Récupération musculaire entre deux exercices consécutifs (fraction de charge conservée). */
export const LOAD_DECAY = 0.5;
const SECONDARY_LOAD = 0.35;

export const familyOf = (ex: Pick<Exercise, "id" | "variantOf">) => ex.variantOf ?? ex.id;

/** Adéquation 0 → 1 d'un exercice au type de séance. */
export function typeFit(ex: Exercise, type: SessionTypeProfile): number {
  const cat = type.categoryAffinity[ex.category] ?? 0;
  if (cat === 0) return 0;
  let fit = cat;
  if (type.zones && type.zones.length > 0) {
    const inZone = (m: MuscleId) => type.zones!.includes(MUSCLE_ZONE[m]);
    const p = ex.primaryMuscles.length;
    const s = ex.secondaryMuscles.length;
    const num = ex.primaryMuscles.filter(inZone).length + 0.5 * ex.secondaryMuscles.filter(inZone).length;
    const den = p + 0.5 * s;
    const zoneMatch = den > 0 ? num / den : 0;
    fit = 0.45 * cat + 0.55 * zoneMatch;
  }
  if (type.cardioAffinity) {
    const c = type.cardioAffinity;
    fit = (1 - c) * fit + c * ((ex.cardio - 1) / 4);
  }
  return Math.max(0, Math.min(1, fit));
}

function overlap(a: MuscleId[], b: MuscleId[]): number {
  if (a.length === 0) return 0;
  let n = 0;
  for (const m of a) if (b.includes(m)) n++;
  return n / a.length;
}

/** Charge musculaire accumulée après la séquence, avec récupération progressive. */
export function computeLoads(seq: Exercise[]): Map<MuscleId, number> {
  const loads = new Map<MuscleId, number>();
  for (const ex of seq) {
    for (const [m, v] of loads) loads.set(m, v * LOAD_DECAY);
    for (const m of ex.primaryMuscles) loads.set(m, (loads.get(m) ?? 0) + ex.fatigue);
    for (const m of ex.secondaryMuscles) loads.set(m, (loads.get(m) ?? 0) + ex.fatigue * SECONDARY_LOAD);
  }
  return loads;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export function scoreStep(seq: SeqEntry[], candidate: SeqEntry, ctx: ScoringContext): StepScore {
  const { intensity: ip, type: tp, targets } = ctx;
  const w = ip.weights;
  const c = candidate.ex;
  const prev = seq[seq.length - 1]?.ex;
  const prev2 = seq[seq.length - 2]?.ex;
  const parts: StepBreakdown = {
    typeFit: 0,
    intensityFit: 0,
    muscleRepeat: 0,
    cardioFlow: 0,
    fatigue: 0,
    impact: 0,
    diversity: 0,
    composition: 0,
  };

  // 1. Adéquation au type de séance (les exercices A récurrents sont imposés, pas notés).
  if (candidate.role === "main") {
    parts.typeFit = (typeFit(c, tp) - 1) * 2 * w.typeFit;
  }

  // 2. Cohérence avec l'intensité : écart local ET écart de la moyenne du circuit.
  const all = [...seq.map((s) => s.ex), c];
  const n = all.length;
  const avg = (k: "cardio" | "difficulty" | "fatigue") => all.reduce((a, e) => a + e[k], 0) / n;
  const dev = (k: "cardio" | "difficulty" | "fatigue") =>
    0.35 * Math.abs(c[k] - targets[k]) + 0.65 * Math.abs(avg(k) - targets[k]);
  parts.intensityFit = -(dev("cardio") * 1 + dev("difficulty") * 0.8 + dev("fatigue") * 0.5) * w.intensityFit;
  // Public aguerri : un exercice très facile et peu cardio n'a pas sa place hors intensité modérée.
  if (targets.difficulty >= 2.8 && c.difficulty === 1 && c.cardio <= 2) {
    parts.intensityFit -= 0.5 * w.intensityFit;
  }

  // 3. Répétition musculaire (analyse sur les deux exercices précédents).
  if (prev) {
    const rep =
      overlap(c.primaryMuscles, prev.primaryMuscles) +
      0.2 * overlap(c.primaryMuscles, prev.secondaryMuscles) +
      (prev2 ? 0.5 * overlap(c.primaryMuscles, prev2.primaryMuscles) : 0);
    parts.muscleRepeat = -rep * w.muscleRepeat * tp.muscleRepeatFactor;
  }

  // 4. Enchaînement cardio : pénalisé en modérée, neutre en soutenue, favorisé en intense / séance cardio.
  if (prev && prev.cardio >= 4 && c.cardio >= 4) {
    let bias = ip.cardioChainBias + (ctx.isCardioType ? 0.4 : 0);
    if (prev2 && prev2.cardio >= 4 && ip.cardioChainBias < 0) bias += ip.cardioChainBias * 0.7;
    parts.cardioFlow = bias;
  }

  // 5. Fatigue musculaire accumulée sur l'ensemble de ce qui précède.
  const loads = computeLoads(seq.map((s) => s.ex));
  let peak = 0;
  for (const m of c.primaryMuscles) {
    peak = Math.max(peak, (loads.get(m) ?? 0) * LOAD_DECAY + c.fatigue);
  }
  if (peak > ip.fatigueThreshold) {
    parts.fatigue = -(peak - ip.fatigueThreshold) * 0.6 * w.fatigue;
  }

  // 6. Impact articulaire : enchaînements à fort impact et budget moyen.
  if (c.impact >= 4) {
    if (prev && prev.impact >= 4) parts.impact -= 0.9 * w.impact;
    // Trois réceptions lourdes d'affilée : incohérent biomécaniquement, quelle que soit l'intensité.
    if (prev && prev2 && prev.impact >= 4 && prev2.impact >= 4) parts.impact -= 1.5;
  }
  const avgImpact = all.reduce((a, e) => a + e.impact, 0) / n;
  if (avgImpact > ip.impactBudget && c.impact >= 3) {
    parts.impact -= (avgImpact - ip.impactBudget) * 1.5 * w.impact;
  }

  // 7. Diversité des mouvements (sur les exercices B en mode alternance).
  const peers = (ctx.alternation ? seq.filter((s) => s.role === "main") : seq).map((s) => s.ex);
  if (candidate.role === "main") {
    if (prev && prev.pattern === c.pattern) parts.diversity -= 0.6 * w.diversity;
    const samePattern = peers.filter((e) => e.pattern === c.pattern).length;
    parts.diversity -= 0.25 * samePattern * w.diversity;
    const sameFamily = peers.filter((e) => familyOf(e) === familyOf(c)).length;
    // Les séances ciblées tolèrent mieux plusieurs variantes d'une même famille.
    parts.diversity -= 0.9 * sameFamily * w.diversity * Math.max(0.5, tp.muscleRepeatFactor);
    const sameExercise = peers.filter((e) => e.id === c.id).length;
    parts.diversity -= 3 * sameExercise;
  }

  // 8. Composition du circuit selon le type de séance.
  if (candidate.role === "main" && Object.keys(tp.composition).length > 0) {
    const share = tp.composition[c.category] ?? 0;
    const current = peers.filter((e) => e.category === c.category).length;
    const deficit = share * (peers.length + 1) - current;
    parts.composition = clamp(deficit, -1.5, 1) * 0.8 * w.composition;
  }

  const total = Object.values(parts).reduce((a, b) => a + b, 0);
  return { total, parts };
}

export interface CircuitMetrics {
  avgCardio: number;
  avgImpact: number;
  avgDifficulty: number;
  avgFatigue: number;
  /** Nombre de paires consécutives d'exercices très cardio (≥ 4). */
  highCardioPairs: number;
  /** Nombre de paires consécutives à fort impact (≥ 4). */
  highImpactPairs: number;
  /** Paires consécutives partageant au moins un muscle principal. */
  sharedPrimaryPairs: number;
  distinctPatterns: number;
  duplicateExercises: number;
  peakLoad: number;
  muscles: MuscleId[];
  categoryShare: Partial<Record<CategoryId, number>>;
  typeFitAvg: number;
}

export interface CircuitAnalysis {
  score: number;
  metrics: CircuitMetrics;
}

export function circuitMetrics(seq: SeqEntry[], ctx: ScoringContext): CircuitMetrics {
  const exs = seq.map((s) => s.ex);
  const main = seq.filter((s) => s.role === "main").map((s) => s.ex);
  const n = Math.max(1, exs.length);
  let highCardioPairs = 0;
  let highImpactPairs = 0;
  let sharedPrimaryPairs = 0;
  for (let i = 1; i < exs.length; i++) {
    const a = exs[i - 1];
    const b = exs[i];
    if (a.cardio >= 4 && b.cardio >= 4) highCardioPairs++;
    if (a.impact >= 4 && b.impact >= 4) highImpactPairs++;
    if (a.primaryMuscles.some((m) => b.primaryMuscles.includes(m))) sharedPrimaryPairs++;
  }
  let peakLoad = 0;
  for (let i = 1; i <= exs.length; i++) {
    for (const v of computeLoads(exs.slice(0, i)).values()) peakLoad = Math.max(peakLoad, v);
  }
  const muscles = new Set<MuscleId>();
  exs.forEach((e) => e.primaryMuscles.forEach((m) => muscles.add(m)));
  const categoryShare: Partial<Record<CategoryId, number>> = {};
  main.forEach((e) => (categoryShare[e.category] = (categoryShare[e.category] ?? 0) + 1 / Math.max(1, main.length)));
  const ids = main.map((e) => e.id);
  return {
    avgCardio: exs.reduce((a, e) => a + e.cardio, 0) / n,
    avgImpact: exs.reduce((a, e) => a + e.impact, 0) / n,
    avgDifficulty: exs.reduce((a, e) => a + e.difficulty, 0) / n,
    avgFatigue: exs.reduce((a, e) => a + e.fatigue, 0) / n,
    highCardioPairs,
    highImpactPairs,
    sharedPrimaryPairs,
    distinctPatterns: new Set(main.map((e) => e.pattern)).size,
    duplicateExercises: ids.length - new Set(ids).size,
    peakLoad,
    muscles: [...muscles],
    categoryShare,
    typeFitAvg: main.reduce((a, e) => a + typeFit(e, ctx.type), 0) / Math.max(1, main.length),
  };
}

/** Évalue la qualité globale d'un circuit (un round). Plus le score est élevé, meilleur est le circuit. */
export function evaluateCircuit(seq: SeqEntry[], ctx: ScoringContext): CircuitAnalysis {
  let total = 0;
  for (let i = 0; i < seq.length; i++) {
    total += scoreStep(seq.slice(0, i), seq[i], ctx).total;
  }
  // Le circuit se répète : la transition fin → début compte (avec un poids réduit, la récup inter-rounds aidant).
  if (seq.length > 2) {
    const wrap = scoreStep(seq.slice(-2), seq[0], ctx).parts;
    total += 0.5 * (wrap.muscleRepeat + wrap.cardioFlow + wrap.impact);
  }
  const metrics = circuitMetrics(seq, ctx);
  let global = 0;
  // Répartition globale des catégories par rapport à la cible du type de séance.
  const comp = ctx.type.composition;
  if (Object.keys(comp).length > 0) {
    let deviation = 0;
    const cats = new Set([...Object.keys(comp), ...Object.keys(metrics.categoryShare)] as CategoryId[]);
    for (const k of cats) deviation += Math.abs((metrics.categoryShare[k] ?? 0) - (comp[k] ?? 0));
    global -= deviation * 1.5 * ctx.intensity.weights.composition;
  }
  // Groupes musculaires attendus pour le type de séance.
  for (const m of ctx.type.expectedMuscles ?? []) {
    if (!metrics.muscles.includes(m)) global -= 0.6;
  }
  return { score: total / Math.max(1, seq.length) + global, metrics };
}
