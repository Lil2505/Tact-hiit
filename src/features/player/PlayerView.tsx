"use client";

import { CircleCheckBig, Pause, Play, Replace, RotateCcw, SkipBack, SkipForward, Volume2, VolumeX, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ExerciseSelector } from "@/components/exercise/ExerciseSelector";
import { ExerciseThumb } from "@/components/exercise/ExerciseThumb";
import { Button, ButtonLink, IconButton } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/Card";
import { cn } from "@/components/ui/cn";
import { ConfirmModal } from "@/components/ui/Modal";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { toast } from "@/components/ui/toast";
import { TimerDisplay } from "@/components/workout/TimerDisplay";
import { formatDuration, workoutDuration } from "@/generator";
import { useWakeLock } from "@/hooks/useWakeLock";
import { newId } from "@/lib/ids";
import { useSettings } from "@/stores/settings";
import { useWorkouts } from "@/stores/workouts";
import type { Workout } from "@/types/domain";
import { elapsedInPhase, nextWorkPhase, progress, remainingMs, totalDurationMs, type PhaseKind } from "./engine";
import { usePlayer } from "./usePlayer";

/**
 * États visuels de l'entraînement. Chacun a sa couleur ET sa mise en page :
 *  - prep       Préparation : orange, « Premier exercice » annoncé
 *  - work       Effort : menthe, nom de l'exercice dominant, « Ensuite » en bas
 *  - rest       Récupération : gris bleuté sur surface, prochain exercice détaillé
 *  - transition Transition (3 dernières secondes avant un effort) : fond menthe sombre, « Ça repart »
 *  - roundEnd   Fin de round : blanc, « Round N terminé », progression des rounds
 *  - fin de séance : écran dédié (status finished)
 */
type Visual = "prep" | "work" | "rest" | "transition" | "roundEnd";

const VISUAL: Record<Visual, { label: string; color: string; text: string; bg: string; chip: string }> = {
  prep: { label: "Préparation", color: "var(--color-warning)", text: "text-warning", bg: "bg-background", chip: "bg-warning/12" },
  work: { label: "Effort", color: "var(--color-primary)", text: "text-primary", bg: "bg-background", chip: "bg-primary-dark" },
  rest: { label: "Récupération", color: "var(--color-text-secondary)", text: "text-text-secondary", bg: "bg-surface", chip: "bg-surface-elevated" },
  transition: { label: "Ça repart", color: "var(--color-primary)", text: "text-primary", bg: "bg-primary-dark", chip: "bg-background/40" },
  roundEnd: { label: "Fin de round", color: "var(--color-text)", text: "text-text", bg: "bg-surface", chip: "bg-surface-elevated" },
};

const TRANSITION_MS = 3000;

function visualOf(kind: PhaseKind, rem: number): Visual {
  if (kind === "work") return "work";
  if (rem <= TRANSITION_MS) return "transition";
  if (kind === "roundRest") return "roundEnd";
  return kind;
}

const safeArea = "px-5 pb-[max(env(safe-area-inset-bottom),1.25rem)] pt-[max(env(safe-area-inset-top),1rem)]";

/** Résout la séance à jouer : ?id= (séance enregistrée) sinon le brouillon. */
export function PlayerScreen() {
  const saved = useWorkouts((s) => s.saved);
  const draft = useWorkouts((s) => s.draft);
  const [id] = useState(() => new URLSearchParams(window.location.search).get("id"));
  const workout = id ? saved.find((w) => w.id === id) : draft;

  if (!workout || workout.items.length === 0) {
    return (
      <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center p-6">
        <EmptyState
          icon={<Play size={22} />}
          title="Aucune séance à lancer"
          action={
            <ButtonLink href="/generer" variant="primary">
              Générer une séance
            </ButtonLink>
          }
        >
          Génère ou choisis une séance pour démarrer l&apos;entraînement.
        </EmptyState>
      </div>
    );
  }
  return <PlayerView key={workout.id} workout={workout} />;
}

function PlayerView({ workout: initial }: { workout: Workout }) {
  const router = useRouter();
  const settings = useSettings();
  const logSession = useWorkouts((s) => s.logSession);
  const player = usePlayer(initial, {
    prepSec: settings.prepSeconds,
    sound: settings.sound,
    voice: settings.voice,
    countdown: settings.countdownBeeps,
    vibrate: settings.vibrate,
  });
  const { workout, timeline, state, now } = player;
  const live = state.status === "running" || state.status === "paused";
  const wake = useWakeLock(settings.keepAwake && state.status === "running");
  const [quitOpen, setQuitOpen] = useState(false);
  const [replaceUid, setReplaceUid] = useState<string | null>(null);

  // Journalisation de la séance terminée
  useEffect(() => {
    if (player.finishedAt) {
      logSession({
        id: newId("s"),
        workoutId: workout.id,
        name: workout.name,
        completedAt: new Date(player.finishedAt).toISOString(),
        durationSec: Math.round(totalDurationMs(timeline) / 1000),
        rounds: workout.rounds,
        completed: true,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- une seule fois par fin de séance
  }, [player.finishedAt]);

  // Raccourcis clavier (ordinateur)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!live || replaceUid || quitOpen) return;
      if (e.code === "Space") {
        e.preventDefault();
        player.togglePause();
      } else if (e.key === "ArrowRight") player.next();
      else if (e.key === "ArrowLeft") player.prev();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [live, replaceUid, quitOpen, player]);

  const mains = workout.items.filter((i) => i.role === "main");

  // ─── Avant le départ ───
  if (state.status === "idle") {
    return (
      <div className={cn("mx-auto flex min-h-dvh max-w-xl animate-enter flex-col", safeArea)}>
        <div className="flex items-center justify-between">
          <IconButton label="Fermer" variant="tertiary" onClick={() => router.back()}>
            <X size={24} />
          </IconButton>
          <SoundToggle />
        </div>
        <div className="flex flex-1 flex-col justify-center py-8">
          <p className="eyebrow text-primary">Prêt ?</p>
          <h1 className="mt-2 text-title">{workout.name}</h1>
          <p className="mt-2 text-text-secondary tabular">
            <span className="font-semibold text-text">{formatDuration(workoutDuration(workout))}</span> · {workout.rounds} round
            {workout.rounds > 1 ? "s" : ""} · {mains.length} exercices
          </p>
          <ol className="mt-8 space-y-1">
            {workout.items.map((it, i) => (
              <li key={it.uid} className={cn("flex items-center gap-3 py-1", it.role === "alternate" && "text-text-secondary")}>
                <span className="w-6 text-right font-display text-small text-text-tertiary tabular">{i + 1}</span>
                <ExerciseThumb category={it.snapshot.category} size="sm" />
                <span className="flex-1 truncate">{it.snapshot.name}</span>
                <span className="text-small text-text-tertiary tabular">{it.work} s</span>
              </li>
            ))}
          </ol>
        </div>
        <div className="space-y-2">
          {player.restorable && (
            <Button size="lg" block icon={<RotateCcw size={18} />} onClick={player.restore}>
              Reprendre là où j&apos;en étais
            </Button>
          )}
          <Button variant="primary" size="xl" block icon={<Play size={22} fill="currentColor" />} onClick={player.start} className="shadow-primary">
            C&apos;EST PARTI
          </Button>
          <p className="pt-1 text-center text-small text-text-tertiary">
            {settings.prepSeconds > 0 ? `Décompte de ${settings.prepSeconds} s avant le premier exercice. ` : ""}
            {wake.supported ? "L'écran restera allumé pendant la séance." : "Pense à désactiver la mise en veille de l'écran."}
          </p>
        </div>
      </div>
    );
  }

  // ─── Fin de séance ───
  if (state.status === "finished") {
    return (
      <div className={cn("mx-auto flex min-h-dvh max-w-md animate-phase flex-col justify-center", safeArea)}>
        <div className="flex flex-1 flex-col items-center justify-center text-center">
          <span className="flex h-20 w-20 items-center justify-center rounded-xl bg-primary-dark text-primary">
            <CircleCheckBig size={40} strokeWidth={1.75} />
          </span>
          <p className="eyebrow mt-8 text-primary">Fin de séance</p>
          <h1 className="mt-2 text-display">Bravo.</h1>
          <p className="mt-3 text-text-secondary">{workout.name}</p>
          <dl className="mt-10 grid w-full grid-cols-3 divide-x divide-border/60 rounded-lg border border-border/50 bg-surface py-5">
            {(
              [
                ["Durée", formatDuration(totalDurationMs(timeline) / 1000)],
                ["Rounds", String(workout.rounds)],
                ["Exercices", String(mains.length * workout.rounds)],
              ] as const
            ).map(([k, v]) => (
              <div key={k} className="flex flex-col-reverse">
                <dt className="mt-1 text-small text-text-secondary">{k}</dt>
                <dd className="font-display text-heading font-bold tabular">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="flex flex-col gap-2">
          <Button variant="primary" size="lg" block onClick={() => router.replace("/")}>
            Terminer
          </Button>
          <Button size="lg" block icon={<RotateCcw size={18} />} onClick={player.start}>
            Recommencer
          </Button>
        </div>
      </div>
    );
  }

  // ─── En cours ───
  const phase = timeline[state.phaseIndex];
  const item = workout.items[phase.itemIndex];
  const rem = remainingMs(state, timeline, now);
  const phaseFrac = phase.durationMs > 0 ? Math.min(1, elapsedInPhase(state, now) / phase.durationMs) : 1;
  const globalFrac = progress(state, timeline, now);
  const upcoming = phase.kind === "work" ? nextWorkPhase(state, timeline) : undefined;
  const upcomingItem = upcoming ? workout.items[upcoming.itemIndex] : undefined;
  const visual = visualOf(phase.kind, rem);
  const v = VISUAL[visual];
  const isWork = visual === "work";
  const paused = state.status === "paused";

  return (
    <div className={cn("relative flex min-h-dvh flex-col transition-colors duration-200", v.bg)}>
      <div className={cn("mx-auto flex w-full max-w-xl flex-1 flex-col lg:max-w-2xl", safeArea)}>
        {/* En-tête : quitter · round / exercice · son, puis progression globale */}
        <header className="flex items-center justify-between">
          <IconButton
            label="Quitter la séance"
            variant="tertiary"
            onClick={() => {
              player.suspend();
              setQuitOpen(true);
            }}
          >
            <X size={24} />
          </IconButton>
          <div className="text-center tabular">
            <div className="font-display text-body font-semibold">
              Round {phase.round}
              <span className="text-text-tertiary">/{workout.rounds}</span>
            </div>
            <div className="text-small text-text-secondary">
              Exercice {phase.itemIndex + 1}/{workout.items.length}
            </div>
          </div>
          <SoundToggle />
        </header>
        <ProgressBar value={globalFrac} size="sm" label="Progression de la séance" className="mt-3" />

        <section key={visual} className="flex flex-1 animate-phase flex-col items-center justify-center py-3 text-center">
          <span className={cn("inline-flex h-8 items-center rounded-sm px-3 text-overline font-bold uppercase tracking-[0.14em]", v.text, v.chip)}>
            {paused ? "En pause" : v.label}
          </span>

          {visual === "roundEnd" ? (
            <>
              <h1 className="mt-4 text-[clamp(1.75rem,min(8vw,5dvh),2.75rem)] leading-tight">Round {phase.round - 1} terminé</h1>
              <RoundDots done={phase.round - 1} total={workout.rounds} />
            </>
          ) : isWork ? (
            <h1 className="mt-4 text-[clamp(1.75rem,min(8.5vw,5.5dvh),3rem)] leading-[1.1]">{item?.snapshot.name}</h1>
          ) : (
            <>
              <p className="mt-4 text-small text-text-secondary">{phase.kind === "prep" ? "Premier exercice" : "Prochain exercice"}</p>
              <h1 className="mt-1 text-[clamp(1.5rem,min(7vw,4.5dvh),2.25rem)] leading-tight">{item?.snapshot.name}</h1>
            </>
          )}

          <TimerDisplay remainingMs={rem} fraction={phaseFrac} color={v.color} dimmed={paused} className="my-[2dvh] w-[min(76vw,22rem,36dvh)] [@media(max-height:640px)]:w-[31dvh]" />

          <div className="flex min-h-12 items-center justify-center">
            {isWork ? (
              upcomingItem ? (
                <span className="inline-flex items-center gap-3 text-body text-text-secondary">
                  <ExerciseThumb category={upcomingItem.snapshot.category} size="sm" className="[@media(max-height:640px)]:hidden" />
                  <span>
                    Ensuite : <span className="font-semibold text-text">{upcomingItem.snapshot.name}</span>
                  </span>
                </span>
              ) : (
                <span className="font-semibold text-primary">Dernier effort</span>
              )
            ) : item ? (
              <span className="flex max-w-md items-center gap-3 text-left text-small text-text-secondary">
                <ExerciseThumb category={item.snapshot.category} size="md" active={visual === "transition"} className="[@media(max-height:640px)]:hidden" />
                <span className="line-clamp-3 [@media(max-height:640px)]:line-clamp-2">{item.snapshot.description}</span>
              </span>
            ) : null}
          </div>
        </section>

        <footer className="space-y-2">
          <div className="flex items-center justify-center gap-5">
            <IconButton label="Exercice précédent" size="xl" onClick={player.prev}>
              <SkipBack size={26} fill="currentColor" />
            </IconButton>
            <button
              type="button"
              aria-label={paused ? "Reprendre" : "Pause"}
              onClick={player.togglePause}
              className="flex h-[min(6rem,11dvh)] min-h-16 w-[min(6rem,11dvh)] min-w-16 items-center justify-center rounded-xl bg-primary text-on-primary shadow-primary transition-[transform,background-color] hover:bg-primary-hover active:scale-95"
            >
              {paused ? <Play size={40} fill="currentColor" /> : <Pause size={40} fill="currentColor" />}
            </button>
            <IconButton label="Exercice suivant" size="xl" onClick={player.next}>
              <SkipForward size={26} fill="currentColor" />
            </IconButton>
          </div>
          <div className="flex justify-center">
            <Button
              variant="tertiary"
              size="sm"
              icon={<Replace size={16} />}
              onClick={() => {
                player.suspend();
                setReplaceUid(item?.uid ?? null);
              }}
            >
              Remplacer cet exercice
            </Button>
          </div>
        </footer>
      </div>

      {replaceUid && item && (
        <ExerciseSelector
          open
          onClose={() => setReplaceUid(null)}
          title="Remplacer pendant la séance"
          reference={item.snapshot}
          equipment={workout.params?.equipment}
          excludeIds={[item.exerciseId]}
          onPick={(ex) => {
            player.replaceCurrent(replaceUid, ex);
            setReplaceUid(null);
            toast(`${ex.name} pour tous les rounds restants`);
          }}
        />
      )}

      <ConfirmModal
        open={quitOpen}
        onClose={() => setQuitOpen(false)}
        title="Quitter la séance ?"
        message="La séance est en pause. Tu pourras la reprendre plus tard, à l'endroit exact où tu l'as laissée."
        actions={
          <>
            <Button
              size="lg"
              variant="primary"
              onClick={() => {
                setQuitOpen(false);
                player.togglePause();
              }}
            >
              Continuer la séance
            </Button>
            <Button size="lg" onClick={() => router.back()}>
              Quitter (reprendre plus tard)
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                player.discard();
                router.back();
              }}
            >
              Abandonner la séance
            </Button>
          </>
        }
      />
    </div>
  );
}

function RoundDots({ done, total }: { done: number; total: number }) {
  return (
    <div className="mt-3 flex gap-1.5" aria-label={`${done} round${done > 1 ? "s" : ""} sur ${total}`}>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={cn("h-1.5 w-6 rounded-full", i < done ? "bg-primary" : "bg-border")} />
      ))}
    </div>
  );
}

function SoundToggle() {
  const sound = useSettings((s) => s.sound);
  const voice = useSettings((s) => s.voice);
  const set = useSettings((s) => s.set);
  const on = sound || voice;
  return (
    <IconButton
      label={on ? "Couper le son" : "Activer le son"}
      variant="tertiary"
      onClick={() => set(on ? { sound: false, voice: false } : { sound: true, voice: true })}
    >
      {on ? <Volume2 size={22} /> : <VolumeX size={22} />}
    </IconButton>
  );
}
