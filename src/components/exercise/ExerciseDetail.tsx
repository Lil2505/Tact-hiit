"use client";

import { ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Chip } from "@/components/ui/controls";
import { ScoreMeter } from "@/components/ui/ProgressBar";
import { CATEGORY_LABEL, MUSCLE_LABEL, PATTERN_LABEL } from "@/data/taxonomy";
import { familyOf } from "@/generator";
import { useEquipmentList, useLibrary } from "@/stores/library";
import type { Exercise } from "@/types/domain";
import { ExerciseThumb } from "./ExerciseThumb";
import { equipmentIcon } from "./icons";

/** Fiche détaillée d'un exercice : description, indicateurs, muscles, matériel, variantes. */
export function ExerciseDetail({ ex, onSelectVariant }: { ex: Exercise; onSelectVariant?: (id: string) => void }) {
  const library = useLibrary();
  const equipment = useEquipmentList();
  const variants = library.filter((e) => familyOf(e) === familyOf(ex) && e.id !== ex.id);
  const eqLabel = (id: string) => equipment.find((e) => e.id === id)?.label ?? id;

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-4">
        <ExerciseThumb category={ex.category} media={ex.media} size="xl" />
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap gap-1.5">
            <Badge>{CATEGORY_LABEL[ex.category]}</Badge>
            <Badge tone="outline">{PATTERN_LABEL[ex.pattern]}</Badge>
            {ex.source === "custom" && <Badge tone="primary">Perso</Badge>}
          </div>
          <p className="text-body leading-relaxed">{ex.description}</p>
          {ex.media?.video && (
            <a href={ex.media.video} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-small font-medium text-primary hover:text-primary-hover">
              Voir la démonstration <ExternalLink size={14} />
            </a>
          )}
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-x-6 gap-y-3 rounded-lg border border-border/50 bg-surface-elevated/40 p-4 text-small">
        {(
          [
            ["Cardio", ex.cardio],
            ["Impact", ex.impact],
            ["Difficulté", ex.difficulty],
            ["Fatigue", ex.fatigue],
          ] as const
        ).map(([label, v]) => (
          <div key={label} className="flex items-center justify-between gap-2">
            <dt className="text-text-secondary">{label}</dt>
            <dd>
              <ScoreMeter value={v} label={label} />
            </dd>
          </div>
        ))}
      </dl>

      <dl className="space-y-3 text-small">
        <div>
          <dt className="eyebrow mb-1">Muscles principaux</dt>
          <dd>{ex.primaryMuscles.map((m) => MUSCLE_LABEL[m]).join(", ")}</dd>
        </div>
        {ex.secondaryMuscles.length > 0 && (
          <div>
            <dt className="eyebrow mb-1">Secondaires</dt>
            <dd className="text-text-secondary">{ex.secondaryMuscles.map((m) => MUSCLE_LABEL[m]).join(", ")}</dd>
          </div>
        )}
        <div>
          <dt className="eyebrow mb-2">Matériel</dt>
          <dd className="flex flex-wrap gap-2">
            {ex.equipment.map((id) => {
              const Icon = equipmentIcon(id);
              return (
                <span key={id} className="inline-flex items-center gap-1.5 rounded-sm bg-surface-elevated px-2.5 py-1.5">
                  <Icon size={14} className="text-text-secondary" />
                  {eqLabel(id)}
                </span>
              );
            })}
          </dd>
        </div>
      </dl>

      {variants.length > 0 && (
        <div>
          <h3 className="eyebrow mb-2 font-sans">Variantes</h3>
          <div className="flex flex-wrap gap-2">
            {variants.map((v) => (
              <Chip key={v.id} onClick={() => onSelectVariant?.(v.id)}>
                {v.name}
                {!v.variantOf && <span className="text-text-tertiary">base</span>}
              </Chip>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
