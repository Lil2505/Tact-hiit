import { MoreHorizontal, Play, Star } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { cn } from "@/components/ui/cn";
import { INTENSITY_LABEL } from "@/data/taxonomy";
import { formatDuration, workoutDuration } from "@/generator";
import type { Workout } from "@/types/domain";

/**
 * Carte de séance : nom, durée, structure, aperçu des exercices ; lancement direct.
 * `compact` : une ligne (accueil).
 */
export function WorkoutCard({
  workout: w,
  onOpen,
  onMore,
  compact,
}: {
  workout: Workout;
  onOpen?: () => void;
  onMore?: () => void;
  compact?: boolean;
}) {
  const mains = w.items.filter((i) => i.role === "main");
  return (
    <div className={cn("flex items-center gap-3 rounded-lg border border-border/50 bg-surface transition-colors hover:border-border", compact ? "p-3 pl-4" : "p-4")}>
      <button type="button" onClick={onOpen} className="min-w-0 flex-1 text-left">
        <span className="flex items-center gap-1.5">
          {w.favorite && <Star size={14} className="shrink-0 fill-warning text-warning" aria-label="Favori" />}
          <span className="truncate font-display text-body font-semibold">{w.name}</span>
        </span>
        <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-small text-text-secondary tabular">
          <span className="font-semibold text-text">{formatDuration(workoutDuration(w))}</span>
          <span aria-hidden>·</span>
          <span>
            {w.rounds} × {mains.length} exercices
          </span>
          {!compact && w.params && <Badge>{INTENSITY_LABEL[w.params.intensity]}</Badge>}
          {!compact && w.structure === "alternance" && <Badge tone="outline">Alternance</Badge>}
        </span>
        {!compact && <span className="mt-2 block truncate text-small text-text-tertiary">{mains.map((i) => i.snapshot.name).join(" · ")}</span>}
      </button>
      {onMore && (
        <button
          type="button"
          aria-label="Plus d'actions"
          onClick={onMore}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-text-secondary transition-colors hover:bg-surface-elevated hover:text-text"
        >
          <MoreHorizontal size={20} />
        </button>
      )}
      <Link
        href={`/entrainement?id=${w.id}`}
        aria-label={`Lancer ${w.name}`}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-primary text-on-primary transition-colors hover:bg-primary-hover active:scale-95"
      >
        <Play size={18} fill="currentColor" />
      </Link>
    </div>
  );
}
