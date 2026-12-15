"use client";

import { useMemo, useState } from "react";
import { Chip } from "@/components/ui/controls";
import { SearchInput } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { CATEGORIES, MUSCLE_LABEL } from "@/data/taxonomy";
import { familyOf } from "@/generator";
import { useLibrary } from "@/stores/library";
import type { CategoryId, Exercise, ExerciseSnapshot } from "@/types/domain";
import { ExerciseCard } from "./ExerciseCard";

/** Similarité entre deux exercices : propose des remplacements pertinents en premier. */
export function similarity(a: Exercise, ref: ExerciseSnapshot | Exercise): number {
  let s = 0;
  if (a.category === ref.category) s += 2;
  if (a.pattern === ref.pattern) s += 1;
  if (familyOf(a) === familyOf(ref)) s += 1.5;
  s += a.primaryMuscles.filter((m) => ref.primaryMuscles.includes(m)).length * 0.8;
  s -= Math.abs(a.cardio - ref.cardio) * 0.4 + Math.abs(a.difficulty - ref.difficulty) * 0.3;
  return s;
}

export function normalize(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/** Sélecteur d'exercice (remplacement, ajout) : recherche, filtres, tri par similarité. */
export function ExerciseSelector({
  open,
  onClose,
  onPick,
  title = "Choisir un exercice",
  reference,
  equipment,
  excludeIds = [],
}: {
  open: boolean;
  onClose: () => void;
  onPick: (ex: Exercise) => void;
  title?: string;
  reference?: ExerciseSnapshot;
  equipment?: string[];
  excludeIds?: string[];
}) {
  const library = useLibrary();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<CategoryId | "all">(reference?.category ?? "all");
  const [mineOnly, setMineOnly] = useState(!!equipment);

  const list = useMemo(() => {
    const q = normalize(query.trim());
    return library
      .filter((e) => e.active && !excludeIds.includes(e.id))
      .filter((e) => !mineOnly || !equipment || e.equipment.every((x) => equipment.includes(x)))
      .filter((e) => category === "all" || e.category === category)
      .filter((e) => !q || normalize(e.name).includes(q) || e.primaryMuscles.some((m) => normalize(MUSCLE_LABEL[m]).includes(q)))
      .sort((a, b) => (reference ? similarity(b, reference) - similarity(a, reference) : a.name.localeCompare(b.name, "fr")));
  }, [library, query, category, mineOnly, equipment, excludeIds, reference]);

  return (
    <Modal open={open} onClose={onClose} title={title} size="full">
      <div className="sticky top-0 z-10 -mx-5 space-y-3 bg-surface px-5 pb-3">
        <SearchInput value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Exercice, muscle…" />
        <div className="-mx-5 flex gap-2 overflow-x-auto px-5 no-scrollbar">
          {equipment && (
            <Chip selected={mineOnly} onClick={() => setMineOnly(!mineOnly)}>
              Mon matériel
            </Chip>
          )}
          <Chip selected={category === "all"} onClick={() => setCategory("all")}>
            Tous
          </Chip>
          {CATEGORIES.map((c) => (
            <Chip key={c.id} selected={category === c.id} onClick={() => setCategory(c.id)}>
              {c.label}
            </Chip>
          ))}
        </div>
        {reference && <p className="text-small text-text-tertiary">Classés par similarité avec « {reference.name} »</p>}
      </div>
      <ul className="-mx-2.5 space-y-1">
        {list.map((e) => (
          <li key={e.id}>
            <ExerciseCard exercise={e} onClick={() => onPick(e)} meta={<>C{e.cardio} · D{e.difficulty}</>} />
          </li>
        ))}
        {list.length === 0 && <li className="py-10 text-center text-text-secondary">Aucun exercice ne correspond.</li>}
      </ul>
    </Modal>
  );
}
