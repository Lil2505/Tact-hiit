import {
  BicepsFlexed,
  Cable,
  Dumbbell,
  Flame,
  Footprints,
  HeartPulse,
  Package,
  PersonStanding,
  RectangleHorizontal,
  Shield,
  Spline,
  StretchHorizontal,
  Weight,
  type LucideIcon,
} from "lucide-react";
import type { CategoryId } from "@/types/domain";

/** Icônes de catégorie (Lucide uniquement, trait uniforme). */
export const CATEGORY_ICON: Record<CategoryId, LucideIcon> = {
  cardio: HeartPulse,
  full_body: Flame,
  haut_du_corps: BicepsFlexed,
  bas_du_corps: Footprints,
  abdos: Shield,
  mobilite: StretchHorizontal,
};

/** Icônes de matériel ; un matériel personnalisé reçoit une icône générique. */
const EQUIPMENT_ICON: Record<string, LucideIcon> = {
  poids_du_corps: PersonStanding,
  corde: Cable,
  halteres: Dumbbell,
  kettlebell: Weight,
  elastiques: Spline,
  banc: RectangleHorizontal,
};

export function equipmentIcon(id: string): LucideIcon {
  return EQUIPMENT_ICON[id] ?? Package;
}
