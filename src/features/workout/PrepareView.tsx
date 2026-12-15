"use client";

import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Lock,
  LockOpen,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Replace,
  Save,
  Share2,
  Trash2,
  Zap,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ExerciseSelector } from "@/components/exercise/ExerciseSelector";
import { ExerciseThumb } from "@/components/exercise/ExerciseThumb";
import { ActionBar, Page, PageHeader } from "@/components/layout/PageHeader";
import { Button, ButtonLink, IconButton } from "@/components/ui/Button";
import { Card, EmptyState, SectionHeader } from "@/components/ui/Card";
import { cn } from "@/components/ui/cn";
import { StepperField } from "@/components/ui/controls";
import { Input, Label } from "@/components/ui/Input";
import { ConfirmModal, Modal } from "@/components/ui/Modal";
import { ScoreMeter } from "@/components/ui/ProgressBar";
import { toast } from "@/components/ui/toast";
import { INTENSITY_LABEL, SESSION_TYPE_LABEL } from "@/data/taxonomy";
import { formatDuration, workoutDuration } from "@/generator";
import { useGenerate } from "@/features/generator/useGenerate";
import { createShareLink, shareOrCopy } from "@/services/share";
import { useSettings, type QuickParams } from "@/stores/settings";
import { useWorkouts } from "@/stores/workouts";
import type { Exercise, Workout, WorkoutItem } from "@/types/domain";
import * as ops from "./operations";

type PendingTiming = { patch: { work?: number; rest?: number }; role?: WorkoutItem["role"]; count: number };

function mode(values: number[]): number {
  const counts = new Map<number, number>();
  values.forEach((v) => counts.set(v, (counts.get(v) ?? 0) + 1));
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0;
}

const sec = (v: number) => `${v} s`;

export function PrepareView() {
  const router = useRouter();
  const draft = useWorkouts((s) => s.draft);
  const draftOrigin = useWorkouts((s) => s.draftOrigin);
  const warnings = useWorkouts((s) => s.draftWarnings);
  const updateDraft = useWorkouts((s) => s.updateDraft);
  const setDraft = useWorkouts((s) => s.setDraft);
  const saveDraft = useWorkouts((s) => s.saveDraft);
  const lastParams = useSettings((s) => s.lastParams);
  const generate = useGenerate();

  const [activeUid, setActiveUid] = useState<string | null>(null);
  const [picker, setPicker] = useState<null | { mode: "replace" | "replace-all" | "add"; uid?: string }>(null);
  const [regenOpen, setRegenOpen] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);
  const [pendingTiming, setPendingTiming] = useState<PendingTiming | null>(null);
  const [editingName, setEditingName] = useState(false);

  const stats = useMemo(() => (draft ? ops.workoutStats(draft) : null), [draft]);

  if (!draft || !stats) {
    return (
      <Page width="sm">
        <PageHeader title="Préparation" />
        <EmptyState
          icon={<Zap size={22} />}
          title="Aucune séance en préparation"
          action={
            <ButtonLink href="/generer" variant="primary" icon={<Zap size={18} fill="currentColor" />}>
              Générer une séance
            </ButtonLink>
          }
        >
          Génère un circuit pour l&apos;ajuster ici avant de démarrer.
        </EmptyState>
      </Page>
    );
  }

  const w = draft;
  const params: QuickParams = w.params ?? lastParams;
  const isAlt = w.structure === "alternance";
  const mains = w.items.filter((i) => i.role === "main");
  const alts = w.items.filter((i) => i.role === "alternate");
  const active = w.items.find((i) => i.uid === activeUid) ?? null;
  const activeIndex = active ? w.items.indexOf(active) : -1;
  const duration = workoutDuration(w);

  const update = (fn: (w: Workout) => Workout) => updateDraft(fn);

  /** Changement global d'intervalle : confirmation si des temps ont été personnalisés. */
  const applyTiming = (patch: { work?: number; rest?: number }, role?: WorkoutItem["role"]) => {
    const count = ops.countCustomTimings(w, role);
    if (count > 0) setPendingTiming({ patch, role, count });
    else update((d) => ops.applyInterval(d, patch, { role }));
  };

  const regenerate = (keep: boolean) => {
    setRegenOpen(false);
    const result = generate(params, keep ? { preserve: w } : {});
    if (!result.ok) {
      toast(result.error.message);
      return;
    }
    const next: Workout = draftOrigin
      ? { ...result.workout, id: w.id, name: w.name, createdAt: w.createdAt, favorite: w.favorite }
      : result.workout;
    setDraft(next, { origin: draftOrigin, warnings: result.warnings });
    toast(keep ? "Circuit régénéré, modifications conservées" : "Nouveau circuit généré");
  };

  const onRegenerateClick = () => {
    if (ops.hasManualChanges(w)) setRegenOpen(true);
    else regenerate(false);
  };

  const onPick = (ex: Exercise) => {
    if (!picker) return;
    if (picker.mode === "add") {
      update((d) => ops.addItem(d, ex, { afterUid: picker.uid }));
      toast("Exercice ajouté");
    } else if (picker.mode === "replace-all") {
      update((d) => ops.replaceAllAlternates(d, ex));
      toast(`« ${ex.name} » remplace l'exercice récurrent`);
    } else if (picker.uid) {
      update((d) => ops.replaceItem(d, picker.uid!, ex));
      toast("Exercice remplacé");
    }
    setPicker(null);
    setActiveUid(null);
  };

  const onShare = async () => {
    const url = await createShareLink(w);
    const r = await shareOrCopy(url, w.name);
    if (r === "copied") toast("Lien copié");
  };

  const workDefault = mode(mains.map((i) => i.work));
  const restDefault = mode(mains.map((i) => i.rest));

  // Mobile : actions secondaires en icônes carrées ; desktop : boutons libellés.
  const actions = (compact: boolean) => (
    <>
      {compact ? (
        <>
          <IconButton label="Régénérer" size="lg" onClick={onRegenerateClick}>
            <RefreshCw size={20} />
          </IconButton>
          <IconButton label="Enregistrer" size="lg" onClick={() => setSaveOpen(true)}>
            <Save size={20} />
          </IconButton>
        </>
      ) : (
        <>
          <Button size="lg" onClick={onRegenerateClick} icon={<RefreshCw size={19} />}>
            Régénérer
          </Button>
          <Button size="lg" onClick={() => setSaveOpen(true)} icon={<Save size={19} />}>
            Enregistrer
          </Button>
        </>
      )}
      <Button
        size="lg"
        variant="primary"
        className={compact ? "min-w-0 flex-1 font-display" : "col-span-2 font-display"}
        icon={<Play size={20} fill="currentColor" />}
        disabled={w.items.length === 0}
        onClick={() => router.push("/entrainement")}
      >
        DÉMARRER
      </Button>
    </>
  );

  return (
    <Page width="xl" className="pb-8 lg:pb-0">
      <PageHeader
        back="/generer"
        title={
          editingName ? (
            <Input
              autoFocus
              defaultValue={w.name}
              maxLength={80}
              aria-label="Nom de la séance"
              onBlur={(e) => {
                update((d) => ops.rename(d, e.target.value));
                setEditingName(false);
              }}
              onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
              className="font-display text-heading font-semibold"
            />
          ) : (
            <button type="button" onClick={() => setEditingName(true)} className="group flex items-center gap-2 text-left">
              <span className="line-clamp-2">{w.name}</span>
              <Pencil size={16} className="shrink-0 text-text-tertiary transition-colors group-hover:text-text-secondary" />
            </button>
          )
        }
        action={
          <IconButton label="Partager la séance" variant="tertiary" onClick={onShare}>
            <Share2 size={20} />
          </IconButton>
        }
      />

      <div className="lg:grid lg:grid-cols-[22rem_minmax(0,1fr)] lg:items-start lg:gap-10">
        {/* Colonne réglages */}
        <div className="space-y-3 lg:sticky lg:top-8">
          <Card padding="lg">
            <p className="eyebrow">Durée estimée</p>
            <p className="mt-2 whitespace-nowrap font-display text-metric font-bold tabular">{formatDuration(duration)}</p>
            <p className="mt-2 text-small text-text-secondary">
              {w.rounds} round{w.rounds > 1 ? "s" : ""} × {mains.length} exercice{mains.length > 1 ? "s" : ""}
              {w.params && (
                <>
                  {" "}
                  · {SESSION_TYPE_LABEL[w.params.sessionType]} · {INTENSITY_LABEL[w.params.intensity]}
                </>
              )}
            </p>
            <dl className="mt-5 grid grid-cols-3 gap-3 border-t border-border/50 pt-4 text-small text-text-secondary">
              {(
                [
                  ["Cardio", stats.cardio],
                  ["Impact", stats.impact],
                  ["Difficulté", stats.difficulty],
                ] as const
              ).map(([k, v]) => (
                <div key={k} className="space-y-2">
                  <dt>{k}</dt>
                  <dd>
                    <ScoreMeter value={v} label={k} />
                  </dd>
                </div>
              ))}
            </dl>
          </Card>

          {warnings.length > 0 && (
            <div className="flex gap-3 rounded-lg border border-warning/30 bg-warning/10 p-3 text-small text-text">
              <AlertTriangle size={18} className="mt-0.5 shrink-0 text-warning" />
              <ul className="space-y-1">
                {warnings.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <StepperField title="Rounds" value={w.rounds} min={1} max={20} label="les rounds" onChange={(v) => update((d) => ops.setRounds(d, v))} />
            <StepperField
              title="Récup. rounds"
              value={w.roundRest}
              min={0}
              max={300}
              step={15}
              label="la récupération entre rounds"
              format={sec}
              onChange={(v) => update((d) => ops.setRoundRest(d, v))}
            />
            {isAlt ? (
              <>
                <StepperField
                  title="Durée A"
                  value={mode(alts.map((i) => i.work))}
                  min={5}
                  max={300}
                  step={5}
                  label="la durée A"
                  format={sec}
                  onChange={(v) => applyTiming({ work: v }, "alternate")}
                />
                <StepperField title="Durée B" value={workDefault} min={5} max={300} step={5} label="la durée B" format={sec} onChange={(v) => applyTiming({ work: v }, "main")} />
                <div className="col-span-2">
                  <StepperField title="Repos entre blocs" value={restDefault} min={0} max={120} step={5} label="le repos" format={sec} onChange={(v) => applyTiming({ rest: v })} />
                </div>
              </>
            ) : (
              <>
                <StepperField title="Effort" value={workDefault} min={5} max={300} step={5} label="l'effort" format={sec} onChange={(v) => applyTiming({ work: v })} />
                <StepperField title="Repos" value={restDefault} min={0} max={120} step={5} label="le repos" format={sec} onChange={(v) => applyTiming({ rest: v })} />
              </>
            )}
          </div>

          <div className="hidden lg:grid lg:grid-cols-2 lg:gap-2 lg:pt-3">{actions(false)}</div>
        </div>

        {/* Circuit */}
        <section className="mt-8 lg:mt-0">
          <SectionHeader title="Circuit · 1 round" action={<span className="hidden text-small text-text-tertiary sm:inline">Touche un exercice pour le modifier</span>} />
          <ol className="space-y-2">
            {w.items.map((it, i) => {
              const alt = it.role === "alternate";
              const last = i === w.items.length - 1;
              return (
                <li key={it.uid}>
                  <button
                    type="button"
                    onClick={() => setActiveUid(it.uid)}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-lg border p-3 text-left transition-colors active:scale-[0.99]",
                      alt ? "border-transparent bg-surface/50 py-2 hover:bg-surface" : "border-border/50 bg-surface hover:border-border hover:bg-surface-elevated/60",
                    )}
                  >
                    <span className="w-6 shrink-0 text-center font-display text-small font-semibold text-text-tertiary tabular">
                      {isAlt ? (alt ? "A" : "B") : i + 1}
                    </span>
                    <ExerciseThumb category={it.snapshot.category} size={alt ? "sm" : "md"} />
                    <span className="min-w-0 flex-1">
                      <span className={cn("block truncate font-semibold", alt && "font-medium text-text-secondary")}>{it.snapshot.name}</span>
                      <span className="block text-small text-text-tertiary tabular">
                        <span className={it.customTiming ? "font-medium text-primary" : "text-text-secondary"}>{it.work} s</span>
                        {!last && it.rest > 0 && <> · repos {it.rest} s</>}
                      </span>
                    </span>
                    {it.locked && <Lock size={16} className="shrink-0 text-text-tertiary" aria-label="Conservé lors d'une régénération" />}
                  </button>
                </li>
              );
            })}
          </ol>
          <Button
            variant="tertiary"
            block
            className="mt-2 border border-dashed border-border"
            icon={<Plus size={18} />}
            onClick={() => setPicker({ mode: "add" })}
          >
            Ajouter un exercice
          </Button>
        </section>
      </div>

      <div className="lg:hidden">
        <ActionBar>{actions(true)}</ActionBar>
      </div>

      {/* Fiche d'un élément */}
      <Modal open={!!active} onClose={() => setActiveUid(null)} title={active?.snapshot.name}>
        {active && (
          <div className="space-y-5">
            <div className="flex gap-4">
              <ExerciseThumb category={active.snapshot.category} size="lg" />
              <p className="text-small leading-relaxed text-text-secondary">{active.snapshot.description}</p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <StepperField
                title="Effort"
                value={active.work}
                min={5}
                max={300}
                step={5}
                label="l'effort"
                format={sec}
                onChange={(v) => update((d) => ops.setItemTiming(d, active.uid, { work: v }))}
              />
              <StepperField
                title="Repos après"
                value={active.rest}
                min={0}
                max={120}
                step={5}
                label="le repos"
                format={sec}
                onChange={(v) => update((d) => ops.setItemTiming(d, active.uid, { rest: v }))}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Button icon={<Replace size={18} />} onClick={() => setPicker({ mode: "replace", uid: active.uid })}>
                Remplacer
              </Button>
              {active.role === "alternate" ? (
                <Button icon={<Replace size={18} />} onClick={() => setPicker({ mode: "replace-all" })}>
                  Tous les A
                </Button>
              ) : (
                <Button icon={<Plus size={18} />} onClick={() => setPicker({ mode: "add", uid: active.uid })}>
                  Ajouter après
                </Button>
              )}
              <Button icon={<ArrowUp size={18} />} disabled={activeIndex === 0} onClick={() => update((d) => ops.moveItem(d, active.uid, activeIndex - 1))}>
                Monter
              </Button>
              <Button
                icon={<ArrowDown size={18} />}
                disabled={activeIndex === w.items.length - 1}
                onClick={() => update((d) => ops.moveItem(d, active.uid, activeIndex + 1))}
              >
                Descendre
              </Button>
              <Button icon={active.locked ? <LockOpen size={18} /> : <Lock size={18} />} onClick={() => update((d) => ops.toggleLock(d, active.uid))}>
                {active.locked ? "Déverrouiller" : "Verrouiller"}
              </Button>
              <Button
                variant="danger"
                icon={<Trash2 size={18} />}
                disabled={w.items.length <= 1}
                onClick={() => {
                  update((d) => ops.removeItem(d, active.uid));
                  setActiveUid(null);
                }}
              >
                Supprimer
              </Button>
            </div>
            <p className="text-small leading-relaxed text-text-tertiary">
              Un exercice verrouillé reste à sa place si tu régénères le circuit. Les exercices modifiés à la main sont verrouillés automatiquement.
            </p>
          </div>
        )}
      </Modal>

      {picker && (
        <ExerciseSelector
          key={`${picker.mode}-${picker.uid ?? ""}`}
          open
          onClose={() => setPicker(null)}
          onPick={onPick}
          title={picker.mode === "add" ? "Ajouter un exercice" : "Remplacer l'exercice"}
          reference={picker.mode === "replace" ? w.items.find((i) => i.uid === picker.uid)?.snapshot : picker.mode === "replace-all" ? alts[0]?.snapshot : undefined}
          equipment={params.equipment}
          excludeIds={picker.mode === "replace" ? [w.items.find((i) => i.uid === picker.uid)?.exerciseId ?? ""] : []}
        />
      )}

      <ConfirmModal
        open={regenOpen}
        onClose={() => setRegenOpen(false)}
        title="Régénérer le circuit ?"
        message={
          <>
            Tu as personnalisé cette séance ({ops.lockedCount(w)} exercice{ops.lockedCount(w) > 1 ? "s" : ""} verrouillé
            {ops.lockedCount(w) > 1 ? "s" : ""}). Que veux-tu conserver ?
          </>
        }
        actions={
          <>
            <Button variant="primary" size="lg" onClick={() => regenerate(true)}>
              Garder mes modifications
            </Button>
            <Button size="lg" onClick={() => regenerate(false)}>
              Tout régénérer
            </Button>
            <Button variant="tertiary" onClick={() => setRegenOpen(false)}>
              Annuler
            </Button>
          </>
        }
      />

      <ConfirmModal
        open={!!pendingTiming}
        onClose={() => setPendingTiming(null)}
        title="Temps personnalisés"
        message={`${pendingTiming?.count} exercice(s) ont des temps réglés à la main. Faut-il aussi les modifier ?`}
        actions={
          <>
            <Button
              variant="primary"
              size="lg"
              onClick={() => {
                update((d) => ops.applyInterval(d, pendingTiming!.patch, { role: pendingTiming!.role }));
                setPendingTiming(null);
              }}
            >
              Conserver mes temps personnalisés
            </Button>
            <Button
              size="lg"
              onClick={() => {
                update((d) => ops.applyInterval(d, pendingTiming!.patch, { role: pendingTiming!.role, overrideCustom: true }));
                setPendingTiming(null);
              }}
            >
              Tout remplacer
            </Button>
          </>
        }
      />

      <SaveModal
        open={saveOpen}
        onClose={() => setSaveOpen(false)}
        defaultName={w.name}
        canUpdate={!!draftOrigin}
        onSave={(name, asNew) => {
          saveDraft({ name, asNew });
          setSaveOpen(false);
          toast("Séance enregistrée");
        }}
      />
    </Page>
  );
}

function SaveModal({
  open,
  onClose,
  defaultName,
  canUpdate,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  defaultName: string;
  canUpdate: boolean;
  onSave: (name: string, asNew: boolean) => void;
}) {
  const [name, setName] = useState(defaultName);
  return (
    <Modal open={open} onClose={onClose} title="Enregistrer la séance">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          onSave(name, false);
        }}
      >
        <Label label="Nom de la séance">
          <Input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} autoFocus />
        </Label>
        <Button type="submit" variant="primary" size="lg" block>
          {canUpdate ? "Mettre à jour" : "Enregistrer"}
        </Button>
        {canUpdate && (
          <Button size="lg" block onClick={() => onSave(name, true)}>
            Enregistrer comme nouvelle séance
          </Button>
        )}
        <p className="text-center text-small">
          <Link href="/seances" className="text-text-secondary underline-offset-2 hover:text-text hover:underline">
            Voir mes séances
          </Link>
        </p>
      </form>
    </Modal>
  );
}
