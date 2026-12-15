"use client";

import { Lock, Plus, RotateCcw, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { ExerciseForm } from "@/components/exercise/ExerciseForm";
import { normalize } from "@/components/exercise/ExerciseSelector";
import { ExerciseThumb } from "@/components/exercise/ExerciseThumb";
import { Page, PageHeader, PageSkeleton } from "@/components/layout/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { CardList, EmptyState, SectionHeader } from "@/components/ui/Card";
import { Button, IconButton } from "@/components/ui/Button";
import { cn } from "@/components/ui/cn";
import { Segmented } from "@/components/ui/controls";
import { Input, SearchInput } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { toast } from "@/components/ui/toast";
import { NATIVE_EXERCISES } from "@/data/exercises";
import { CATEGORIES, CATEGORY_LABEL, MUSCLES } from "@/data/taxonomy";
import { slugify } from "@/lib/ids";
import { getSupabase, isSupabaseConfigured } from "@/services/supabase/client";
import { useEquipmentList, useLibrary, useLibraryStore } from "@/stores/library";
import type { Exercise } from "@/types/domain";

type Access = "checking" | "local" | "admin" | "denied";

/**
 * Accès à l'administration :
 *  - mode local (pas de Supabase) : les modifications ne concernent que cet appareil ;
 *  - Supabase configuré : réservé aux comptes dont profiles.role = 'admin' (vérifié aussi par RLS côté base).
 */
function useAdminAccess(): Access {
  const [access, setAccess] = useState<Access>(isSupabaseConfigured() ? "checking" : "local");
  useEffect(() => {
    const sb = getSupabase();
    if (!sb) return;
    (async () => {
      const { data: auth } = await sb.auth.getUser();
      if (!auth.user) return setAccess("denied");
      const { data } = await sb.from("profiles").select("role").eq("id", auth.user.id).maybeSingle();
      setAccess(data?.role === "admin" ? "admin" : "denied");
    })().catch(() => setAccess("denied"));
  }, []);
  return access;
}

export function AdminView() {
  const access = useAdminAccess();
  const [tab, setTab] = useState<"exercices" | "materiel" | "taxonomie">("exercices");

  if (access === "checking") return <PageSkeleton />;
  if (access === "denied") {
    return (
      <Page width="sm">
        <PageHeader back="/profil" title="Administration" />
        <EmptyState icon={<Lock size={22} />} title="Accès réservé">
          Seuls les administrateurs de la bibliothèque peuvent modifier les exercices natifs.
        </EmptyState>
      </Page>
    );
  }

  return (
    <Page width="md">
      <PageHeader back="/profil" title="Administration" subtitle="Bibliothèque d'exercices" />
      {access === "local" && (
        <p className="mb-5 rounded-lg border border-warning/30 bg-warning/10 px-4 py-3 text-small text-text">
          Mode local : les modifications s&apos;appliquent uniquement à cet appareil. En production, cet espace est réservé aux
          comptes administrateurs.
        </p>
      )}
      <Segmented
        className="mb-5"
        value={tab}
        onChange={setTab}
        options={[
          { id: "exercices", label: "Exercices" },
          { id: "materiel", label: "Matériel" },
          { id: "taxonomie", label: "Référentiels" },
        ]}
      />
      {tab === "exercices" && <ExercisesAdmin />}
      {tab === "materiel" && <EquipmentAdmin />}
      {tab === "taxonomie" && <TaxonomyAdmin />}
    </Page>
  );
}

function ExercisesAdmin() {
  const library = useLibrary();
  const { overrides, setOverride, resetOverride, upsertCustom, removeCustom } = useLibraryStore();
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<null | { ex?: Exercise }>(null);
  const nativeIds = useMemo(() => new Set(NATIVE_EXERCISES.map((e) => e.id)), []);

  const list = library
    .filter((e) => !query || normalize(e.name).includes(normalize(query)))
    .sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name, "fr"));

  const save = (ex: Exercise) => {
    if (nativeIds.has(ex.id)) {
      const base = NATIVE_EXERCISES.find((n) => n.id === ex.id)!;
      const patch: Partial<Exercise> = {};
      (Object.keys(ex) as (keyof Exercise)[]).forEach((k) => {
        if (JSON.stringify(ex[k]) !== JSON.stringify(base[k])) (patch as Record<string, unknown>)[k] = ex[k];
      });
      resetOverride(ex.id);
      if (Object.keys(patch).length) setOverride(ex.id, patch);
    } else {
      upsertCustom({ ...ex, source: "custom" });
    }
    setEditing(null);
    toast("Exercice enregistré");
  };

  return (
    <>
      <div className="mb-3 flex gap-2">
        <SearchInput value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Rechercher" aria-label="Rechercher un exercice" className="flex-1" />
        <IconButton label="Ajouter un exercice" variant="primary" onClick={() => setEditing({})}>
          <Plus size={22} />
        </IconButton>
      </div>
      <CardList>
        {list.map((e) => {
          const overridden = !!overrides[e.id];
          return (
            <li key={e.id} className="flex items-center gap-3 px-3 py-2.5">
              <ExerciseThumb category={e.category} size="sm" className={cn(!e.active && "opacity-40")} />
              <button type="button" onClick={() => setEditing({ ex: e })} className="min-w-0 flex-1 text-left">
                <div className={cn("flex items-center gap-2 font-medium", !e.active && "text-text-tertiary line-through")}>
                  <span className="truncate">{e.name}</span>
                  {e.source === "custom" ? <Badge tone="primary">Perso</Badge> : overridden ? <Badge tone="warning">Modifié</Badge> : null}
                </div>
                <div className="truncate text-small text-text-tertiary tabular">
                  {CATEGORY_LABEL[e.category]} · C{e.cardio} I{e.impact} D{e.difficulty} F{e.fatigue}
                </div>
              </button>
              {overridden && (
                <IconButton label="Restaurer la version d'origine" variant="tertiary" size="sm" onClick={() => resetOverride(e.id)}>
                  <RotateCcw size={16} />
                </IconButton>
              )}
              {e.source === "custom" && (
                <IconButton label="Supprimer" variant="danger" size="sm" onClick={() => removeCustom(e.id)}>
                  <Trash2 size={16} />
                </IconButton>
              )}
              <label className="relative shrink-0" title={e.active ? "Désactiver" : "Activer"}>
                <input
                  type="checkbox"
                  className="peer sr-only"
                  checked={e.active}
                  aria-label={`${e.name} actif`}
                  onChange={(ev) =>
                    e.source === "custom" ? upsertCustom({ ...e, active: ev.target.checked }) : setOverride(e.id, { active: ev.target.checked })
                  }
                />
                <span className="block h-6 w-10 rounded-full bg-surface-elevated transition-colors peer-checked:bg-primary peer-focus-visible:outline-2 peer-focus-visible:outline-primary" />
                <span className="absolute left-1 top-1 h-4 w-4 rounded-full bg-text-secondary transition-[transform,background-color] peer-checked:translate-x-4 peer-checked:bg-on-primary" />
              </label>
            </li>
          );
        })}
      </CardList>
      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.ex ? editing.ex.name : "Nouvel exercice"} size="full">
        {editing && <ExerciseForm initial={editing.ex} lockId={!!editing.ex} onCancel={() => setEditing(null)} onSubmit={save} />}
      </Modal>
    </>
  );
}

function EquipmentAdmin() {
  const equipment = useEquipmentList();
  const library = useLibrary();
  const { addEquipment, removeEquipment } = useLibraryStore();
  const [label, setLabel] = useState("");

  return (
    <div className="space-y-4">
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const l = label.trim();
          if (!l) return;
          addEquipment({ id: `custom:${slugify(l)}`, label: l, native: false });
          setLabel("");
          toast("Matériel ajouté");
        }}
      >
        <Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Ex. Médecine-ball, TRX…" maxLength={40} />
        <Button type="submit" variant="primary">
          Ajouter
        </Button>
      </form>
      <CardList className="px-4">
        {equipment.map((q) => {
          const count = library.filter((e) => e.equipment.includes(q.id)).length;
          return (
            <li key={q.id} className="flex items-center justify-between gap-3 py-3">
              <span>
                <span className="block font-medium">{q.label}</span>
                <span className="text-small text-text-tertiary">
                  {count} exercice{count > 1 ? "s" : ""} · {q.native ? "natif" : "personnalisé"}
                </span>
              </span>
              {!q.native && (
                <IconButton label={`Supprimer ${q.label}`} variant="tertiary" disabled={count > 0} onClick={() => removeEquipment(q.id)}>
                  <Trash2 size={17} />
                </IconButton>
              )}
            </li>
          );
        })}
      </CardList>
      <p className="text-small text-text-tertiary">Un matériel utilisé par au moins un exercice ne peut pas être supprimé.</p>
    </div>
  );
}

function TaxonomyAdmin() {
  const library = useLibrary();
  return (
    <div className="space-y-6">
      <p className="text-small text-text-secondary">
        Les catégories et groupes musculaires sont utilisés directement par les règles du générateur (profils de séance,
        zones musculaires). Ils sont définis dans <code className="text-text">src/data/taxonomy.ts</code> et, côté base, dans
        les tables <code className="text-text">muscle_groups</code> et <code className="text-text">exercises.category</code>.
      </p>
      <div>
        <SectionHeader title="Catégories" />
        <CardList className="px-4">
          {CATEGORIES.map((c) => (
            <li key={c.id} className="flex justify-between py-3">
              {c.label}
              <span className="text-small text-text-tertiary tabular">{library.filter((e) => e.category === c.id).length}</span>
            </li>
          ))}
        </CardList>
      </div>
      <div>
        <SectionHeader title="Groupes musculaires" />
        <CardList className="px-4">
          {MUSCLES.map((m) => (
            <li key={m.id} className="flex justify-between py-3">
              {m.label}
              <span className="text-small text-text-tertiary tabular">
                {m.zone} · {library.filter((e) => e.primaryMuscles.includes(m.id)).length} princ.
              </span>
            </li>
          ))}
        </CardList>
      </div>
    </div>
  );
}
