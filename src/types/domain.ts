/**
 * Modèle de domaine TACT'HIIT.
 * Ces types sont partagés par le moteur de génération, l'interface et la persistance.
 * Ils ne dépendent d'aucun framework.
 */

export type Score = 1 | 2 | 3 | 4 | 5;

export type CategoryId =
  | "cardio"
  | "full_body"
  | "haut_du_corps"
  | "bas_du_corps"
  | "abdos"
  | "mobilite";

export type MuscleId =
  | "quadriceps"
  | "ischios"
  | "fessiers"
  | "mollets"
  | "adducteurs"
  | "flechisseurs_hanche"
  | "pectoraux"
  | "dos"
  | "epaules"
  | "biceps"
  | "triceps"
  | "abdos"
  | "obliques"
  | "lombaires";

/** Matériel natif ; un matériel personnalisé est une chaîne libre (ex. "custom:medecine-ball"). */
export type EquipmentId =
  | "poids_du_corps"
  | "corde"
  | "halteres"
  | "kettlebell"
  | "elastiques"
  | "banc"
  | (string & {});

/** Schéma de mouvement : sert à mesurer la diversité biomécanique d'un circuit. */
export type MovementPattern =
  | "saut" // corde, sauts sur place
  | "course" // montées de genoux, sprint, talons-fesses
  | "squat"
  | "fente"
  | "charniere" // hinge : swing, soulevé de terre, pont
  | "poussee_horizontale" // pompes
  | "poussee_verticale" // développé, pompes piquées
  | "tirage"
  | "gainage" // isométrique tronc
  | "flexion_tronc" // crunch, relevés
  | "rotation"
  | "quadrupedie" // bear crawl, mountain climbers
  | "complexe" // burpees, thrusters, devil press
  | "mobilite";

export interface ExerciseMedia {
  image?: string;
  video?: string;
}

export interface Exercise {
  /** Identifiant stable (slug) ; ne jamais le changer une fois publié. */
  id: string;
  name: string;
  description: string;
  category: CategoryId;
  primaryMuscles: MuscleId[];
  secondaryMuscles: MuscleId[];
  /** Sollicitation cardiovasculaire 1 → 5. */
  cardio: Score;
  /** Impact articulaire (sauts, réceptions) 1 → 5. */
  impact: Score;
  /** Difficulté technique / exigence 1 → 5. */
  difficulty: Score;
  /** Fatigue musculaire locale générée 1 → 5. */
  fatigue: Score;
  /** Tout le matériel listé est requis. Un exercice au poids du corps requiert "poids_du_corps". */
  equipment: EquipmentId[];
  pattern: MovementPattern;
  /** Identifiant de l'exercice « parent » si c'est une variante (ex. demi-burpee → burpees). */
  variantOf?: string;
  media?: ExerciseMedia;
  active: boolean;
  source: "native" | "custom";
}

/** Copie figée des caractéristiques d'un exercice, stockée avec chaque séance. */
export type ExerciseSnapshot = Omit<Exercise, "active" | "source" | "media"> & {
  source: Exercise["source"];
};

export type Intensity = "moderee" | "soutenue" | "intense";

export type SessionType =
  | "full_body"
  | "cardio"
  | "renforcement"
  | "bas_du_corps"
  | "haut_du_corps"
  | "abdos"
  | "libre";

export interface IntervalFormat {
  work: number; // secondes
  rest: number; // secondes
}

export interface AlternationConfig {
  /** Exercice A récurrent (ex. corde à sauter). */
  exerciseId: string;
  /** Durée de A en secondes. */
  aDuration: number;
  /** Durée de chaque exercice B en secondes. */
  bDuration: number;
  /** Repos après chaque bloc (0 = enchaînement direct). */
  rest: number;
}

export interface GeneratorParams {
  /** Durée souhaitée en minutes : indicative, pas une contrainte stricte. */
  durationMin: number;
  intensity: Intensity;
  sessionType: SessionType;
  equipment: EquipmentId[];
  /** null = format automatique selon l'intensité. */
  interval: IntervalFormat | null;
  alternation: AlternationConfig | null;
  /** Exercices (ou variantes) exclus explicitement. */
  excludedExerciseIds: string[];
  /** Graine pour une génération reproductible. */
  seed?: number;
}

export type ItemRole = "main" | "alternate";

export interface WorkoutItem {
  /** Identifiant unique de l'élément dans la séance (stable lors des déplacements). */
  uid: string;
  exerciseId: string;
  snapshot: ExerciseSnapshot;
  work: number;
  /** Repos après cet exercice (ignoré pour le dernier exercice d'un round). */
  rest: number;
  role: ItemRole;
  /** Élément modifié / choisi manuellement : conservé lors d'une régénération. */
  locked?: boolean;
  /** Temps personnalisés manuellement : non écrasés par un changement global d'intervalle sans confirmation. */
  customTiming?: boolean;
}

export interface Workout {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  favorite: boolean;
  structure: "circuit" | "alternance";
  rounds: number;
  /** Récupération entre deux rounds (secondes). */
  roundRest: number;
  items: WorkoutItem[];
  /** Paramètres ayant servi à la génération (null pour une séance construite / importée à la main). */
  params: GeneratorParams | null;
  seed?: number;
  /** Séance importée depuis un partage : identifiant d'origine, à titre informatif. */
  importedFrom?: string;
}
