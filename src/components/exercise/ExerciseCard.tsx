import type { ReactNode } from "react";
import { cn } from "@/components/ui/cn";
import { CATEGORY_LABEL, MUSCLE_LABEL } from "@/data/taxonomy";
import type { Exercise, ExerciseSnapshot } from "@/types/domain";
import { ExerciseThumb } from "./ExerciseThumb";

/**
 * Carte d'exercice (bibliothèque, sélecteur). Hiérarchie : nom → catégorie · muscles → méta à droite.
 */
export function ExerciseCard({
  exercise,
  onClick,
  meta,
  badge,
  muted,
  className,
}: {
  exercise: Exercise | ExerciseSnapshot;
  onClick?: () => void;
  meta?: ReactNode;
  badge?: ReactNode;
  muted?: boolean;
  className?: string;
}) {
  const media = "media" in exercise ? exercise.media : undefined;
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-3 rounded-lg border border-transparent p-2.5 text-left transition-colors hover:border-border/50 hover:bg-surface active:scale-[0.99]",
        muted && "opacity-45",
        className,
      )}
    >
      <ExerciseThumb category={exercise.category} media={media} />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="truncate text-body font-semibold">{exercise.name}</span>
          {badge}
        </span>
        <span className="block truncate text-small text-text-secondary">
          {CATEGORY_LABEL[exercise.category]} · {exercise.primaryMuscles.map((m) => MUSCLE_LABEL[m]).join(", ")}
        </span>
      </span>
      {meta && <span className="shrink-0 text-right text-small text-text-tertiary tabular">{meta}</span>}
    </button>
  );
}
