/* eslint-disable @next/next/no-img-element -- images fournies par l'utilisateur (URL externes) */
import { cn } from "@/components/ui/cn";
import type { CategoryId, ExerciseMedia } from "@/types/domain";
import { CATEGORY_ICON } from "./icons";

const SIZES = {
  sm: { box: "h-9 w-9 rounded-sm", icon: 16 },
  md: { box: "h-12 w-12 rounded-md", icon: 20 },
  lg: { box: "h-16 w-16 rounded-lg", icon: 26 },
  xl: { box: "h-24 w-24 rounded-lg", icon: 36 },
};

/**
 * Vignette d'exercice homogène : image fournie si disponible, sinon pictogramme de catégorie
 * monochrome (pas de couleur par catégorie : la palette reste sobre).
 */
export function ExerciseThumb({
  category,
  media,
  size = "md",
  active,
  className,
}: {
  category: CategoryId;
  media?: ExerciseMedia;
  size?: keyof typeof SIZES;
  active?: boolean;
  className?: string;
}) {
  const s = SIZES[size];
  if (media?.image) return <img src={media.image} alt="" className={cn(s.box, "shrink-0 object-cover", className)} />;
  const Icon = CATEGORY_ICON[category];
  return (
    <span
      className={cn(
        s.box,
        "flex shrink-0 items-center justify-center border",
        active ? "border-primary/40 bg-primary-dark text-primary" : "border-border/50 bg-surface-elevated text-text-secondary",
        className,
      )}
    >
      <Icon size={s.icon} strokeWidth={1.75} />
    </span>
  );
}
