"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Chip, Field, Segmented, Toggle } from "@/components/ui/controls";
import { Input, Label, Select, Textarea } from "@/components/ui/Input";
import { CATEGORIES, MUSCLES, PATTERN_LABEL } from "@/data/taxonomy";
import { newId, slugify } from "@/lib/ids";
import { useEquipmentList, useLibrary } from "@/stores/library";
import type { CategoryId, Exercise, MovementPattern, MuscleId, Score } from "@/types/domain";

const SCORES: { id: string; label: string }[] = [1, 2, 3, 4, 5].map((n) => ({ id: String(n), label: String(n) }));

const SCORE_FIELDS: { key: "cardio" | "impact" | "difficulty" | "fatigue"; label: string; hint: string }[] = [
  { key: "cardio", label: "Intensité cardio", hint: "1 lent · 5 quasi-sprint" },
  { key: "impact", label: "Impact articulaire", hint: "1 aucun · 5 réceptions lourdes" },
  { key: "difficulty", label: "Difficulté", hint: "1 accessible · 5 très exigeant" },
  { key: "fatigue", label: "Fatigue musculaire", hint: "1 faible · 5 brûlure rapide" },
];

export function emptyExercise(): Exercise {
  return {
    id: "",
    name: "",
    description: "",
    category: "full_body",
    primaryMuscles: [],
    secondaryMuscles: [],
    cardio: 3,
    impact: 2,
    difficulty: 3,
    fatigue: 3,
    equipment: ["poids_du_corps"],
    pattern: "complexe",
    active: true,
    source: "custom",
  };
}

/** Formulaire de fiche exercice (exercice personnalisé ou administration de la bibliothèque). */
export function ExerciseForm({
  initial,
  onSubmit,
  onCancel,
  lockId,
}: {
  initial?: Exercise;
  onSubmit: (ex: Exercise) => void;
  onCancel: () => void;
  /** Exercice natif : l'identifiant ne change jamais. */
  lockId?: boolean;
}) {
  const library = useLibrary();
  const equipment = useEquipmentList();
  const [ex, setEx] = useState<Exercise>(initial ?? emptyExercise());
  const [error, setError] = useState<string | null>(null);
  const set = (patch: Partial<Exercise>) => setEx((e) => ({ ...e, ...patch }));

  const toggleIn = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ex.name.trim()) return setError("Le nom est obligatoire.");
    if (ex.primaryMuscles.length === 0) return setError("Choisis au moins un muscle principal.");
    if (ex.equipment.length === 0) return setError("Indique le matériel requis (ou « Poids du corps »).");
    const id = lockId || ex.id ? ex.id : `perso-${slugify(ex.name) || "exercice"}-${newId("").slice(1, 6)}`;
    onSubmit({
      ...ex,
      id,
      name: ex.name.trim(),
      secondaryMuscles: ex.secondaryMuscles.filter((m) => !ex.primaryMuscles.includes(m)),
    });
  };

  const parents = library.filter((e) => !e.variantOf && e.id !== ex.id && e.category === ex.category);

  return (
    <form onSubmit={submit} className="space-y-6">
      <Label label="Nom">
        <Input value={ex.name} onChange={(e) => set({ name: e.target.value })} maxLength={60} placeholder="Ex. Burpees latéraux" />
      </Label>
      <Label label="Description">
        <Textarea value={ex.description} onChange={(e) => set({ description: e.target.value })} rows={3} maxLength={400} placeholder="Consignes d'exécution" />
      </Label>

      <Field label="Catégorie">
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((c) => (
            <Chip key={c.id} selected={ex.category === c.id} onClick={() => set({ category: c.id as CategoryId })}>
              {c.label}
            </Chip>
          ))}
        </div>
      </Field>

      <Field label="Muscles principaux">
        <div className="flex flex-wrap gap-2">
          {MUSCLES.map((m) => (
            <Chip key={m.id} selected={ex.primaryMuscles.includes(m.id)} onClick={() => set({ primaryMuscles: toggleIn<MuscleId>(ex.primaryMuscles, m.id) })}>
              {m.label}
            </Chip>
          ))}
        </div>
      </Field>

      <Field label="Muscles secondaires">
        <div className="flex flex-wrap gap-2">
          {MUSCLES.filter((m) => !ex.primaryMuscles.includes(m.id)).map((m) => (
            <Chip key={m.id} selected={ex.secondaryMuscles.includes(m.id)} onClick={() => set({ secondaryMuscles: toggleIn<MuscleId>(ex.secondaryMuscles, m.id) })}>
              {m.label}
            </Chip>
          ))}
        </div>
      </Field>

      {SCORE_FIELDS.map((f) => (
        <Field key={f.key} label={f.label} hint={f.hint}>
          <Segmented value={String(ex[f.key])} options={SCORES} onChange={(v) => set({ [f.key]: Number(v) as Score })} />
        </Field>
      ))}

      <Field label="Matériel requis">
        <div className="flex flex-wrap gap-2">
          {equipment.map((q) => (
            <Chip key={q.id} selected={ex.equipment.includes(q.id)} onClick={() => set({ equipment: toggleIn(ex.equipment, q.id) })}>
              {q.label}
            </Chip>
          ))}
        </div>
      </Field>

      <Field label="Type de mouvement" hint="sert à varier les circuits">
        <Select
          value={ex.pattern}
          onChange={(e) => set({ pattern: e.target.value as MovementPattern })}
          aria-label="Type de mouvement"
        >
          {Object.entries(PATTERN_LABEL).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </Select>
      </Field>

      <Field label="Variante de" hint="optionnel">
        <Select
          value={ex.variantOf ?? ""}
          onChange={(e) => set({ variantOf: e.target.value || undefined })}
          aria-label="Variante de"
        >
          <option value="">— Aucune —</option>
          {parents.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </Select>
      </Field>

      <Field label="Illustration" hint="optionnel">
        <div className="space-y-2">
          <Input
            value={ex.media?.image ?? ""}
            onChange={(e) => set({ media: { ...ex.media, image: e.target.value || undefined } })}
            placeholder="URL d'une image"
            inputMode="url"
          />
          <Input
            value={ex.media?.video ?? ""}
            onChange={(e) => set({ media: { ...ex.media, video: e.target.value || undefined } })}
            placeholder="URL d'une vidéo de démonstration"
            inputMode="url"
          />
        </div>
      </Field>

      <div className="rounded-lg border border-border/50 bg-surface px-4">
        <Toggle checked={ex.active} onChange={(active) => set({ active })} label="Actif" hint="Un exercice inactif n'est jamais proposé par le générateur." />
      </div>

      {error && <p className="text-small text-danger">{error}</p>}

      <div className="flex gap-2 pb-safe">
        <Button variant="tertiary" size="lg" onClick={onCancel}>
          Annuler
        </Button>
        <Button type="submit" variant="primary" size="lg" className="flex-1">
          Enregistrer
        </Button>
      </div>
    </form>
  );
}
