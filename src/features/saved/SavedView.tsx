"use client";

import { Bookmark, Copy, History, Pencil, Share2, Star, Trash2, Zap } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Page, PageHeader } from "@/components/layout/PageHeader";
import { Button, ButtonLink } from "@/components/ui/Button";
import { CardList, EmptyState, SectionHeader } from "@/components/ui/Card";
import { Segmented } from "@/components/ui/controls";
import { ConfirmModal, Modal } from "@/components/ui/Modal";
import { toast } from "@/components/ui/toast";
import { WorkoutCard } from "@/components/workout/WorkoutCard";
import { INTENSITY_LABEL, SESSION_TYPE_LABEL } from "@/data/taxonomy";
import { formatDuration } from "@/generator";
import { createShareLink, shareOrCopy } from "@/services/share";
import { useWorkouts } from "@/stores/workouts";
import type { Workout } from "@/types/domain";

export function SavedView() {
  const router = useRouter();
  const saved = useWorkouts((s) => s.saved);
  const history = useWorkouts((s) => s.history);
  const { setDraft, duplicate, remove, toggleFavorite } = useWorkouts.getState();
  const [filter, setFilter] = useState<"all" | "fav">("all");
  const [menuId, setMenuId] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const list = saved
    .filter((w) => filter === "all" || w.favorite)
    .sort((a, b) => Number(b.favorite) - Number(a.favorite) || b.updatedAt.localeCompare(a.updatedAt));
  const menu = saved.find((w) => w.id === menuId) ?? null;
  const favCount = saved.filter((w) => w.favorite).length;

  const edit = (w: Workout) => {
    setDraft(structuredClone(w), { origin: w.id });
    router.push("/seance");
  };

  const share = async (w: Workout) => {
    setMenuId(null);
    const url = await createShareLink(w);
    const r = await shareOrCopy(url, w.name);
    if (r === "copied") toast("Lien de partage copié");
  };

  return (
    <Page width="lg">
      <PageHeader title="Mes séances" subtitle={`${saved.length} séance${saved.length > 1 ? "s" : ""} enregistrée${saved.length > 1 ? "s" : ""}`} />

      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start lg:gap-10">
        <section>
          {saved.length === 0 ? (
            <EmptyState
              icon={<Bookmark size={22} />}
              title="Aucune séance enregistrée"
              action={
                <ButtonLink href="/generer" variant="primary" icon={<Zap size={18} fill="currentColor" />}>
                  Générer ma première séance
                </ButtonLink>
              }
            >
              Enregistre une séance depuis l&apos;écran de préparation pour la retrouver ici.
            </EmptyState>
          ) : (
            <>
              <Segmented
                className="mb-4 sm:max-w-xs"
                value={filter}
                onChange={setFilter}
                options={[
                  { id: "all", label: `Toutes · ${saved.length}` },
                  { id: "fav", label: `Favoris · ${favCount}` },
                ]}
              />
              <ul className="space-y-2">
                {list.map((w) => (
                  <li key={w.id}>
                    <WorkoutCard workout={w} onOpen={() => edit(w)} onMore={() => setMenuId(w.id)} />
                  </li>
                ))}
                {list.length === 0 && <li className="py-8 text-center text-small text-text-secondary">Aucun favori pour l&apos;instant.</li>}
              </ul>
            </>
          )}
        </section>

        <section className="mt-10 lg:mt-0">
          <SectionHeader title="Historique" />
          {history.length === 0 ? (
            <p className="flex items-center gap-3 rounded-lg border border-dashed border-border px-4 py-5 text-small text-text-secondary">
              <History size={18} className="shrink-0 text-text-tertiary" />
              Les séances terminées s&apos;afficheront ici.
            </p>
          ) : (
            <CardList className="px-4">
              {history.slice(0, 10).map((h) => (
                <li key={h.id} className="flex items-center justify-between gap-3 py-3 text-small">
                  <span className="truncate font-medium">{h.name}</span>
                  <span className="shrink-0 text-text-tertiary tabular">
                    {new Date(h.completedAt).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })} · {formatDuration(h.durationSec)}
                  </span>
                </li>
              ))}
            </CardList>
          )}
        </section>
      </div>

      <Modal open={!!menu} onClose={() => setMenuId(null)} title={menu?.name}>
        {menu && (
          <div className="grid gap-2 pb-safe">
            {menu.params && (
              <p className="mb-2 text-small text-text-secondary">
                {SESSION_TYPE_LABEL[menu.params.sessionType]} · {INTENSITY_LABEL[menu.params.intensity]} · créée le{" "}
                {new Date(menu.createdAt).toLocaleDateString("fr-FR")}
              </p>
            )}
            <Button align="start" icon={<Pencil size={18} />} onClick={() => edit(menu)}>
              Modifier
            </Button>
            <Button
              align="start"
              icon={<Star size={18} className={menu.favorite ? "fill-warning text-warning" : undefined} />}
              onClick={() => toggleFavorite(menu.id)}
            >
              {menu.favorite ? "Retirer des favoris" : "Ajouter aux favoris"}
            </Button>
            <Button
              align="start"
              icon={<Copy size={18} />}
              onClick={() => {
                duplicate(menu.id);
                setMenuId(null);
                toast("Séance dupliquée");
              }}
            >
              Dupliquer
            </Button>
            <Button align="start" icon={<Share2 size={18} />} onClick={() => share(menu)}>
              Partager
            </Button>
            <Button
              variant="danger"
              align="start"
              icon={<Trash2 size={18} />}
              onClick={() => {
                setDeleteId(menu.id);
                setMenuId(null);
              }}
            >
              Supprimer
            </Button>
          </div>
        )}
      </Modal>

      <ConfirmModal
        open={!!deleteId}
        onClose={() => setDeleteId(null)}
        title="Supprimer cette séance ?"
        message="Cette action est définitive."
        actions={
          <>
            <Button
              variant="danger"
              size="lg"
              onClick={() => {
                remove(deleteId!);
                setDeleteId(null);
                toast("Séance supprimée");
              }}
            >
              Supprimer
            </Button>
            <Button variant="tertiary" onClick={() => setDeleteId(null)}>
              Annuler
            </Button>
          </>
        }
      />
    </Page>
  );
}
