import type {
  CategoryId,
  EquipmentId,
  Intensity,
  IntervalFormat,
  MovementPattern,
  MuscleId,
  SessionType,
} from "@/types/domain";

export const CATEGORIES: { id: CategoryId; label: string }[] = [
  { id: "cardio", label: "Cardio" },
  { id: "full_body", label: "Full body" },
  { id: "haut_du_corps", label: "Haut du corps" },
  { id: "bas_du_corps", label: "Bas du corps" },
  { id: "abdos", label: "Abdominaux" },
  { id: "mobilite", label: "Mobilité" },
];

export const CATEGORY_LABEL = Object.fromEntries(
  CATEGORIES.map((c) => [c.id, c.label]),
) as Record<CategoryId, string>;

export const MUSCLES: { id: MuscleId; label: string; zone: "bas" | "haut" | "tronc" }[] = [
  { id: "quadriceps", label: "Quadriceps", zone: "bas" },
  { id: "ischios", label: "Ischio-jambiers", zone: "bas" },
  { id: "fessiers", label: "Fessiers", zone: "bas" },
  { id: "mollets", label: "Mollets", zone: "bas" },
  { id: "adducteurs", label: "Adducteurs", zone: "bas" },
  { id: "flechisseurs_hanche", label: "Fléchisseurs de hanche", zone: "bas" },
  { id: "pectoraux", label: "Pectoraux", zone: "haut" },
  { id: "dos", label: "Dos", zone: "haut" },
  { id: "epaules", label: "Épaules", zone: "haut" },
  { id: "biceps", label: "Biceps", zone: "haut" },
  { id: "triceps", label: "Triceps", zone: "haut" },
  { id: "abdos", label: "Abdominaux", zone: "tronc" },
  { id: "obliques", label: "Obliques", zone: "tronc" },
  { id: "lombaires", label: "Lombaires", zone: "tronc" },
];

export const MUSCLE_LABEL = Object.fromEntries(MUSCLES.map((m) => [m.id, m.label])) as Record<
  MuscleId,
  string
>;

export const MUSCLE_ZONE = Object.fromEntries(MUSCLES.map((m) => [m.id, m.zone])) as Record<
  MuscleId,
  "bas" | "haut" | "tronc"
>;

export interface EquipmentDef {
  id: EquipmentId;
  label: string;
  native: boolean;
}

export const NATIVE_EQUIPMENT: EquipmentDef[] = [
  { id: "poids_du_corps", label: "Poids du corps", native: true },
  { id: "corde", label: "Corde à sauter", native: true },
  { id: "halteres", label: "Haltères", native: true },
  { id: "kettlebell", label: "Kettlebell", native: true },
  { id: "elastiques", label: "Élastiques", native: true },
  { id: "banc", label: "Banc ou step", native: true },
];

export const SESSION_TYPES: { id: SessionType; label: string; hint: string }[] = [
  { id: "full_body", label: "Full body", hint: "Tout le corps, équilibré" },
  { id: "cardio", label: "Cardio", hint: "Priorité au souffle" },
  { id: "renforcement", label: "Renforcement", hint: "Charge musculaire" },
  { id: "bas_du_corps", label: "Bas du corps", hint: "Jambes et fessiers" },
  { id: "haut_du_corps", label: "Haut du corps", hint: "Poussée, tirage, épaules" },
  { id: "abdos", label: "Abdominaux", hint: "Sangle abdominale" },
  { id: "libre", label: "Libre", hint: "Sans orientation" },
];

export const SESSION_TYPE_LABEL = Object.fromEntries(
  SESSION_TYPES.map((s) => [s.id, s.label]),
) as Record<SessionType, string>;

export const INTENSITIES: { id: Intensity; label: string }[] = [
  { id: "moderee", label: "Modérée" },
  { id: "soutenue", label: "Soutenue" },
  { id: "intense", label: "Intense" },
];

export const INTENSITY_LABEL = Object.fromEntries(
  INTENSITIES.map((i) => [i.id, i.label]),
) as Record<Intensity, string>;

export const DURATION_PRESETS = [5, 10, 15, 20, 25, 30, 40, 45, 60];

export const INTERVAL_PRESETS: IntervalFormat[] = [
  { work: 20, rest: 10 },
  { work: 30, rest: 10 },
  { work: 30, rest: 15 },
  { work: 40, rest: 15 },
  { work: 45, rest: 15 },
  { work: 50, rest: 10 },
  { work: 60, rest: 0 },
];

export const PATTERN_LABEL: Record<MovementPattern, string> = {
  saut: "Sauts",
  course: "Course",
  squat: "Squat",
  fente: "Fente",
  charniere: "Charnière",
  poussee_horizontale: "Poussée horizontale",
  poussee_verticale: "Poussée verticale",
  tirage: "Tirage",
  gainage: "Gainage",
  flexion_tronc: "Flexion du tronc",
  rotation: "Rotation",
  quadrupedie: "Quadrupédie",
  complexe: "Mouvement complexe",
  mobilite: "Mobilité",
};

export function formatInterval(i: IntervalFormat): string {
  return `${i.work}/${i.rest}`;
}
