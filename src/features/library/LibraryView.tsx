"use client";

import { Ban, Pencil, Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { ExerciseCard } from "@/components/exercise/ExerciseCard";
import { ExerciseDetail } from "@/components/exercise/ExerciseDetail";
import { ExerciseForm } from "@/components/exercise/ExerciseForm";
import { normalize } from "@/components/exercise/ExerciseSelector";
import { CATEGORY_ICON, equipmentIcon } from "@/components/exercise/icons";
import { Page, PageHeader } from "@/components/layout/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Chip, Toggle } from "@/components/ui/controls";
import { SearchInput } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { toast } from "@/components/ui/toast";
import { CATEGORIES, MUSCLE_LABEL } from "@/data/taxonomy";
import { useEquipmentList, useLibrary, useLibraryStore } from "@/stores/library";
import { useSettings } from "@/stores/settings";
import type { CategoryId, Exercise } from "@/types/domain";

export function LibraryView() {
  const library = useLibrary();
  const equipment = useEquipmentList();
  const excluded = useSettings((s) => s.excludedExerciseIds);
  const toggleExcluded = useSettings((s) => s.toggleExcluded);
  const { upsertCustom, removeCustom } = useLibraryStore.getState();

  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<CategoryId | "all">("all");
  const [eqFilter, setEqFilter] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [form, setForm] = useState<null | { initial?: Exercise }>(null);

  const list = useMemo(() => {
    const q = normalize(query.trim());
    return library
      .filter((e) => e.active || e.source === "custom")
      .filter((e) => category === "all" || e.category === category)
      .filter((e) => !eqFilter || e.equipment.includes(eqFilter))
      .filter(
        (e) =>
          !q ||
          normalize(e.name).includes(q) ||
          [...e.primaryMuscles, ...e.secondaryMuscles].some((m) => normalize(MUSCLE_LABEL[m]).includes(q)),
      )
      .sort((a, b) => a.name.localeCompare(b.name, "fr"));
  }, [library, query, category, eqFilter]);

  const open = library.find((e) => e.id === openId) ?? null;

  return (
    <Page width="xl">
      <PageHeader
        title="Exercices"
        subtitle={`${library.filter((e) => e.active).length} exercices disponibles`}
        action={
          <Button variant="secondary" icon={<Plus size={20} />} onClick={() => setForm({})} aria-label="Créer un exercice personnalisé">
            <span className="hidden sm:inline">Créer</span>
          </Button>
        }
      />

      {/* Recherche et filtres (collants sur mobile) */}
      <div className="sticky top-0 z-20 -mx-4 space-y-3 bg-background/95 px-4 pb-3 pt-2 backdrop-blur-xl sm:-mx-6 sm:px-6 lg:static lg:mx-0 lg:bg-transparent lg:px-0 lg:backdrop-blur-none">
        <SearchInput value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Exercice, muscle…" aria-label="Rechercher un exercice" className="lg:max-w-md" />
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 no-scrollbar sm:-mx-6 sm:px-6 lg:mx-0 lg:flex-wrap lg:px-0">
          <Chip selected={category === "all"} onClick={() => setCategory("all")}>
            Tous
          </Chip>
          {CATEGORIES.map((c) => {
            const Icon = CATEGORY_ICON[c.id];
            return (
              <Chip key={c.id} selected={category === c.id} onClick={() => setCategory(c.id)} icon={<Icon />}>
                {c.label}
              </Chip>
            );
          })}
        </div>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 no-scrollbar sm:-mx-6 sm:px-6 lg:mx-0 lg:flex-wrap lg:px-0">
          {equipment.map((q) => {
            const Icon = equipmentIcon(q.id);
            return (
              <Chip key={q.id} selected={eqFilter === q.id} onClick={() => setEqFilter(eqFilter === q.id ? null : q.id)} icon={<Icon />} size="sm">
                {q.label}
              </Chip>
            );
          })}
        </div>
      </div>

      <p className="mb-2 mt-3 text-small text-text-tertiary" aria-live="polite">
        {list.length} résultat{list.length > 1 ? "s" : ""}
      </p>
      <ul className="-mx-2.5 grid gap-1 md:grid-cols-2 xl:grid-cols-3 lg:gap-x-4">
        {list.map((e) => {
          const isExcluded = excluded.includes(e.id);
          return (
            <li key={e.id}>
              <ExerciseCard
                exercise={e}
                onClick={() => setOpenId(e.id)}
                muted={isExcluded || !e.active}
                badge={
                  <>
                    {e.source === "custom" && <Badge tone="primary">Perso</Badge>}
                    {isExcluded && <Ban size={14} className="shrink-0 text-danger" aria-label="Exclu du générateur" />}
                  </>
                }
              />
            </li>
          );
        })}
        {list.length === 0 && <li className="col-span-full py-12 text-center text-text-secondary">Aucun exercice ne correspond.</li>}
      </ul>

      <Modal open={!!open} onClose={() => setOpenId(null)} title={open?.name} size="lg">
        {open && (
          <div className="space-y-6">
            <ExerciseDetail ex={open} onSelectVariant={setOpenId} />
            <div className="rounded-lg border border-border/50 px-4">
              <Toggle
                checked={excluded.includes(open.id)}
                onChange={() => toggleExcluded(open.id)}
                icon={<Ban />}
                label="Exclure du générateur"
                hint="Cet exercice ne sera plus jamais proposé automatiquement."
              />
            </div>
            {open.source === "custom" && (
              <div className="grid grid-cols-2 gap-2">
                <Button icon={<Pencil size={18} />} onClick={() => setForm({ initial: open })}>
                  Modifier
                </Button>
                <Button
                  variant="danger"
                  icon={<Trash2 size={18} />}
                  onClick={() => {
                    removeCustom(open.id);
                    setOpenId(null);
                    toast("Exercice supprimé");
                  }}
                >
                  Supprimer
                </Button>
              </div>
            )}
          </div>
        )}
      </Modal>

      <Modal open={!!form} onClose={() => setForm(null)} title={form?.initial ? "Modifier l'exercice" : "Nouvel exercice"} size="full">
        {form && (
          <ExerciseForm
            initial={form.initial}
            onCancel={() => setForm(null)}
            onSubmit={(ex) => {
              upsertCustom({ ...ex, source: "custom" });
              setForm(null);
              setOpenId(ex.id);
              toast("Exercice enregistré, disponible pour le générateur");
            }}
          />
        )}
      </Modal>
    </Page>
  );
}
