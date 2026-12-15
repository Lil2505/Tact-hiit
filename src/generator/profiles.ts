import type { CategoryId, Intensity, IntervalFormat, MuscleId, SessionType } from "@/types/domain";

/**
 * Profils de pondération.
 * Toute la « personnalité » du générateur est ici : ajuster ces valeurs suffit à faire évoluer
 * le comportement sans toucher à l'algorithme.
 */

export interface IntensityProfile {
  defaultInterval: IntervalFormat;
  /** Récupération par défaut entre deux rounds (secondes). */
  roundRest: number;
  /** Valeurs moyennes visées sur le circuit. */
  target: { cardio: number; difficulty: number; fatigue: number };
  /** Impact moyen au-delà duquel les exercices à fort impact sont pénalisés. */
  impactBudget: number;
  /** Charge musculaire accumulée (avec récupération progressive) tolérée avant pénalité. */
  fatigueThreshold: number;
  /** < 0 pénalise, > 0 favorise deux exercices très cardio consécutifs. */
  cardioChainBias: number;
  weights: {
    typeFit: number;
    intensityFit: number;
    muscleRepeat: number;
    fatigue: number;
    impact: number;
    diversity: number;
    composition: number;
  };
  /** Température du tirage : variété des circuits. */
  temperature: number;
}

export const INTENSITY_PROFILES: Record<Intensity, IntensityProfile> = {
  moderee: {
    defaultInterval: { work: 30, rest: 15 },
    roundRest: 60,
    target: { cardio: 2.8, difficulty: 2.4, fatigue: 2.5 },
    impactBudget: 2.4,
    fatigueThreshold: 4.2,
    cardioChainBias: -0.7,
    weights: {
      typeFit: 2.2,
      intensityFit: 1.0,
      muscleRepeat: 1.3,
      fatigue: 0.9,
      impact: 1.1,
      diversity: 1.0,
      composition: 0.9,
    },
    temperature: 0.35,
  },
  soutenue: {
    defaultInterval: { work: 40, rest: 15 },
    roundRest: 45,
    target: { cardio: 3.4, difficulty: 2.9, fatigue: 3.0 },
    impactBudget: 3.0,
    fatigueThreshold: 5.8,
    cardioChainBias: 0,
    weights: {
      typeFit: 2.2,
      intensityFit: 1.1,
      muscleRepeat: 0.75,
      fatigue: 0.55,
      impact: 0.8,
      diversity: 0.85,
      composition: 0.9,
    },
    temperature: 0.35,
  },
  intense: {
    defaultInterval: { work: 45, rest: 15 },
    roundRest: 45,
    target: { cardio: 4.0, difficulty: 3.5, fatigue: 3.6 },
    impactBudget: 3.5,
    fatigueThreshold: 8,
    cardioChainBias: 0.3,
    weights: {
      typeFit: 2.2,
      intensityFit: 1.3,
      muscleRepeat: 0.35,
      fatigue: 0.2,
      // On garde une gestion raisonnable des impacts même en intense.
      impact: 0.6,
      diversity: 0.7,
      composition: 0.8,
    },
    temperature: 0.35,
  },
};

export type Zone = "bas" | "haut" | "tronc";

export interface SessionTypeProfile {
  /** Affinité 0 → 1 par catégorie ; 0 = incompatible (exclu). */
  categoryAffinity: Record<CategoryId, number>;
  /** Zones musculaires ciblées : affine l'adéquation (un cardio « jambes » convient au bas du corps). */
  zones?: Zone[];
  /** Le type valorise-t-il le score cardio de l'exercice ? */
  cardioAffinity?: number;
  /** Répartition visée des catégories dans le circuit. */
  composition: Partial<Record<CategoryId, number>>;
  /** Multiplicateur de la pénalité de répétition musculaire (< 1 pour les séances ciblées). */
  muscleRepeatFactor: number;
  /** Décalage des cibles d'intensité. */
  targetShift?: { cardio?: number; fatigue?: number };
  /** Muscles dont la présence est attendue au moins une fois dans le circuit. */
  expectedMuscles?: MuscleId[];
}

const NONE: Record<CategoryId, number> = {
  cardio: 0,
  full_body: 0,
  haut_du_corps: 0,
  bas_du_corps: 0,
  abdos: 0,
  mobilite: 0,
};

export const SESSION_TYPE_PROFILES: Record<SessionType, SessionTypeProfile> = {
  full_body: {
    categoryAffinity: { ...NONE, cardio: 0.8, full_body: 1, haut_du_corps: 0.9, bas_du_corps: 0.9, abdos: 0.75 },
    composition: { cardio: 0.25, full_body: 0.2, bas_du_corps: 0.2, haut_du_corps: 0.2, abdos: 0.15 },
    muscleRepeatFactor: 1,
    expectedMuscles: ["quadriceps", "pectoraux", "abdos"],
  },
  cardio: {
    categoryAffinity: { ...NONE, cardio: 1, full_body: 0.9, bas_du_corps: 0.5, haut_du_corps: 0.25, abdos: 0.4 },
    cardioAffinity: 0.6,
    composition: { cardio: 0.55, full_body: 0.3, bas_du_corps: 0.1, abdos: 0.05 },
    muscleRepeatFactor: 0.7,
    targetShift: { cardio: 0.7 },
  },
  renforcement: {
    categoryAffinity: { ...NONE, cardio: 0.25, full_body: 0.75, haut_du_corps: 1, bas_du_corps: 1, abdos: 0.85 },
    composition: { haut_du_corps: 0.32, bas_du_corps: 0.32, abdos: 0.16, full_body: 0.15, cardio: 0.05 },
    muscleRepeatFactor: 0.6,
    targetShift: { cardio: -0.9, fatigue: 0.4 },
    expectedMuscles: ["quadriceps", "fessiers", "pectoraux", "abdos"],
  },
  bas_du_corps: {
    categoryAffinity: { ...NONE, bas_du_corps: 1, full_body: 0.6, cardio: 0.5, abdos: 0.3 },
    zones: ["bas"],
    composition: { bas_du_corps: 0.65, cardio: 0.15, full_body: 0.12, abdos: 0.08 },
    muscleRepeatFactor: 0.35,
    targetShift: { cardio: -0.3, fatigue: 0.3 },
    expectedMuscles: ["quadriceps", "fessiers"],
  },
  haut_du_corps: {
    categoryAffinity: { ...NONE, haut_du_corps: 1, full_body: 0.5, abdos: 0.5, cardio: 0.3 },
    zones: ["haut"],
    composition: { haut_du_corps: 0.65, abdos: 0.15, full_body: 0.12, cardio: 0.08 },
    muscleRepeatFactor: 0.4,
    targetShift: { cardio: -0.8, fatigue: 0.3 },
    expectedMuscles: ["pectoraux", "epaules", "triceps"],
  },
  abdos: {
    categoryAffinity: { ...NONE, abdos: 1, cardio: 0.35, haut_du_corps: 0.35, full_body: 0.3 },
    zones: ["tronc"],
    composition: { abdos: 0.7, cardio: 0.15, full_body: 0.1, haut_du_corps: 0.05 },
    muscleRepeatFactor: 0.3,
    targetShift: { cardio: -0.9 },
    expectedMuscles: ["abdos", "obliques"],
  },
  libre: {
    categoryAffinity: { ...NONE, cardio: 0.85, full_body: 0.85, haut_du_corps: 0.85, bas_du_corps: 0.85, abdos: 0.85 },
    composition: {},
    muscleRepeatFactor: 1,
  },
};

/** En dessous de ce seuil d'adéquation, un exercice est jugé incompatible avec le type de séance. */
export const MIN_TYPE_FIT = 0.3;
