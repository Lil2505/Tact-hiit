"use client";

import { Download, Play } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo } from "@/components/brand/Logo";
import { ExerciseThumb } from "@/components/exercise/ExerciseThumb";
import { Page, PageSkeleton } from "@/components/layout/PageHeader";
import { CardList, EmptyState } from "@/components/ui/Card";
import { Button, ButtonLink } from "@/components/ui/Button";
import { toast } from "@/components/ui/toast";
import { formatDuration, workoutDuration } from "@/generator";
import { cloneWorkout } from "@/features/workout/operations";
import { resolveSharedWorkout } from "@/services/share";
import { useLibrary } from "@/stores/library";
import { useWorkouts } from "@/stores/workouts";
import type { Workout } from "@/types/domain";

/** Consultation d'une séance partagée : aucun compte requis. */
export function ShareView() {
  const router = useRouter();
  const library = useLibrary();
  const upsert = useWorkouts((s) => s.upsert);
  const setDraft = useWorkouts((s) => s.setDraft);
  const [workout, setWorkout] = useState<Workout | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    resolveSharedWorkout(window.location, library)
      .then((w) => {
        if (cancelled) return;
        if (!w) setError("Ce lien ne contient pas de séance.");
        setWorkout(w);
      })
      .catch((e: Error) => !cancelled && setError(e.message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
    // La bibliothèque est lue une fois à l'ouverture du lien.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading) return <PageSkeleton />;

  if (error || !workout) {
    return (
      <Page width="sm" className="space-y-8 pt-8">
        <Logo />
        <EmptyState
          title="Séance introuvable"
          action={
            <ButtonLink href="/generer" variant="primary">
              Générer ma propre séance
            </ButtonLink>
          }
        >
          {error}
        </EmptyState>
      </Page>
    );
  }

  const importIt = () => {
    // Copie indépendante : nouveaux identifiants, aucune liaison avec la séance d'origine.
    const copy = cloneWorkout(workout, { importedFrom: "partage" });
    upsert(copy);
    toast("Séance ajoutée à mes séances");
    router.push("/seances");
  };

  const launch = () => {
    setDraft(cloneWorkout(workout));
    router.push("/entrainement");
  };

  const mains = workout.items.filter((i) => i.role === "main");

  return (
    <Page width="md" className="pb-8">
      <p className="eyebrow pt-4 text-primary">Séance partagée</p>
      <h1 className="mt-2 text-title">{workout.name}</h1>
      <p className="mt-2 text-text-secondary tabular">
        <span className="font-semibold text-text">{formatDuration(workoutDuration(workout))}</span> · {workout.rounds} round{workout.rounds > 1 ? "s" : ""} · {mains.length} exercices
      </p>

      <CardList className="mt-6">
        {workout.items.map((it, i) => (
          <li key={it.uid} className="flex items-center gap-3 px-3 py-2.5">
            <span className="w-6 text-center font-display text-small text-text-tertiary tabular">{i + 1}</span>
            <ExerciseThumb category={it.snapshot.category} size="sm" />
            <span className="min-w-0 flex-1 truncate font-medium">{it.snapshot.name}</span>
            <span className="text-small text-text-tertiary tabular">
              {it.work}s{it.rest > 0 && i < workout.items.length - 1 ? ` / ${it.rest}s` : ""}
            </span>
          </li>
        ))}
      </CardList>
      <p className="mt-3 text-small text-text-secondary">Récupération entre les rounds : {workout.roundRest} s</p>

      <div className="mt-8 grid gap-2 sm:grid-cols-2">
        <Button variant="primary" size="lg" icon={<Download size={19} />} onClick={importIt}>
          Importer dans mes séances
        </Button>
        <Button size="lg" icon={<Play size={18} fill="currentColor" />} onClick={launch}>
          Lancer sans enregistrer
        </Button>
      </div>
    </Page>
  );
}
