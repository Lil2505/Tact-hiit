"use client";

import { AlertTriangle, ChevronDown, Repeat2, SlidersHorizontal, Zap } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { equipmentIcon } from "@/components/exercise/icons";
import { ActionBar, Page, PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { cn } from "@/components/ui/cn";
import { Chip, Field, Segmented, SelectTile, StepperField, Toggle } from "@/components/ui/controls";
import { Slider } from "@/components/ui/Slider";
import { INTENSITIES, INTENSITY_LABEL, INTERVAL_PRESETS, SESSION_TYPES, SESSION_TYPE_LABEL } from "@/data/taxonomy";
import { INTENSITY_PROFILES, type GenerationError } from "@/generator";
import { useEquipmentList, useLibrary } from "@/stores/library";
import { useSettings, type QuickParams } from "@/stores/settings";
import { useWorkouts } from "@/stores/workouts";
import type { AlternationConfig, Exercise, GeneratorParams } from "@/types/domain";
import { useGenerate } from "./useGenerate";

const DEFAULT_ALT: AlternationConfig = { exerciseId: "corde-a-sauter", aDuration: 30, bDuration: 30, rest: 0 };
const DURATION_MARKS = [5, 15, 30, 45, 60, 90];

export function GeneratorView() {
  const router = useRouter();
  const lastParams = useSettings((s) => s.lastParams);
  const setSettings = useSettings((s) => s.set);
  const setDraft = useWorkouts((s) => s.setDraft);
  const equipmentList = useEquipmentList();
  const library = useLibrary();
  const generate = useGenerate();

  const [p, setP] = useState<QuickParams>(lastParams);
  const [customInterval, setCustomInterval] = useState(
    !!lastParams.interval && !INTERVAL_PRESETS.some((i) => i.work === lastParams.interval!.work && i.rest === lastParams.interval!.rest),
  );
  const [advanced, setAdvanced] = useState(!!lastParams.interval || !!lastParams.alternation);
  const [error, setError] = useState<GenerationError | null>(null);

  const update = (patch: Partial<QuickParams>) => {
    setError(null);
    setP((prev) => ({ ...prev, ...patch }));
  };

  const autoInterval = INTENSITY_PROFILES[p.intensity].defaultInterval;

  // Candidats pour l'exercice A récurrent : exercices cardio ou full body très cardio.
  const alternationCandidates = useMemo(
    () =>
      library
        .filter((e) => e.active && (e.category === "cardio" || (e.category === "full_body" && e.cardio >= 4)))
        .sort((a, b) => Number(b.id === "corde-a-sauter") - Number(a.id === "corde-a-sauter") || b.cardio - a.cardio)
        .slice(0, 10),
    [library],
  );

  const pickAlternate = (ex: Exercise) => {
    const missing = ex.equipment.filter((e) => !p.equipment.includes(e));
    update({
      alternation: { ...(p.alternation ?? DEFAULT_ALT), exerciseId: ex.id },
      ...(missing.length ? { equipment: [...p.equipment, ...missing] } : {}),
    });
  };

  const toggleAlternation = (on: boolean) => {
    if (!on) return update({ alternation: null });
    const rope = library.find((e) => e.id === "corde-a-sauter");
    const first = p.equipment.includes("corde") && rope ? rope : alternationCandidates.find((e) => e.equipment.every((q) => p.equipment.includes(q))) ?? rope;
    const missing = first ? first.equipment.filter((e) => !p.equipment.includes(e)) : [];
    update({
      alternation: { ...DEFAULT_ALT, exerciseId: first?.id ?? DEFAULT_ALT.exerciseId },
      ...(missing.length ? { equipment: [...p.equipment, ...missing] } : {}),
    });
  };

  const toggleEquipment = (id: string) => {
    const has = p.equipment.includes(id);
    update({ equipment: has ? p.equipment.filter((e) => e !== id) : [...p.equipment, id] });
  };

  const onGenerate = () => {
    const result = generate(p);
    if (!result.ok) {
      setError(result.error);
      requestAnimationFrame(() => document.getElementById("gen-error")?.scrollIntoView({ behavior: "smooth", block: "center" }));
      return;
    }
    setSettings({ lastParams: p });
    setDraft(result.workout, { warnings: result.warnings });
    router.push("/seance");
  };

  const applySuggestion = (patch: Partial<GeneratorParams>) => {
    const { excludedExerciseIds, ...rest } = patch;
    if (excludedExerciseIds) setSettings({ excludedExerciseIds });
    update(rest);
  };

  const altEx = p.alternation ? library.find((e) => e.id === p.alternation!.exerciseId) : undefined;
  const format = p.alternation
    ? `Alternance ${p.alternation.aDuration}/${p.alternation.bDuration}`
    : p.interval
      ? `${p.interval.work} s / ${p.interval.rest} s`
      : `Auto · ${autoInterval.work} s / ${autoInterval.rest} s`;

  const generateButton = (size: "lg" | "xl") => (
    <Button variant="primary" size={size} block icon={<Zap size={20} fill="currentColor" />} onClick={onGenerate}>
      GÉNÉRER MA SÉANCE
    </Button>
  );

  return (
    <Page width="lg" className="pb-8 lg:pb-0">
      <PageHeader title="Nouvelle séance" subtitle="Quelques choix, et ton circuit est prêt." back="/" />

      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start lg:gap-10">
        <div className="space-y-8">
          {/* Durée */}
          <Field
            label="Durée"
            hint={
              <span>
                <span className="font-display text-heading font-semibold text-text tabular">{p.durationMin}</span> min · indicative
              </span>
            }
          >
            <Slider
              value={p.durationMin}
              onChange={(durationMin) => update({ durationMin })}
              min={5}
              max={90}
              step={5}
              label="Durée de la séance en minutes"
              marks={DURATION_MARKS}
            />
          </Field>

          <Field label="Intensité">
            <Segmented value={p.intensity} options={INTENSITIES} onChange={(intensity) => update({ intensity })} />
          </Field>

          <Field label="Type de séance">
            <div className="flex flex-wrap gap-2">
              {SESSION_TYPES.map((t) => (
                <Chip key={t.id} selected={p.sessionType === t.id} onClick={() => update({ sessionType: t.id })}>
                  {t.label}
                </Chip>
              ))}
            </div>
          </Field>

          <Field label="Matériel disponible" hint={`${p.equipment.length} sélectionné${p.equipment.length > 1 ? "s" : ""}`}>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {equipmentList.map((e) => {
                const Icon = equipmentIcon(e.id);
                return <SelectTile key={e.id} selected={p.equipment.includes(e.id)} onClick={() => toggleEquipment(e.id)} icon={<Icon />} label={e.label} />;
              })}
            </div>
          </Field>

          {/* Paramètres avancés */}
          <section className="rounded-lg border border-border/50 bg-surface">
            <button
              type="button"
              aria-expanded={advanced}
              onClick={() => setAdvanced(!advanced)}
              className="flex min-h-14 w-full items-center gap-3 px-4 text-left"
            >
              <SlidersHorizontal size={20} className="shrink-0 text-text-secondary" />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">Paramètres avancés</span>
                <span className="block truncate text-small text-text-secondary">{format}</span>
              </span>
              <ChevronDown size={20} className={cn("shrink-0 text-text-tertiary transition-transform", advanced && "rotate-180")} />
            </button>

            {advanced && (
              <div className="animate-enter space-y-6 border-t border-border/50 px-4 pb-4 pt-5">
                <Field label="Intervalles" hint="effort / repos">
                  <div className={cn("space-y-3", p.alternation && "pointer-events-none opacity-40")}>
                    <div className="flex flex-wrap gap-2">
                      <Chip
                        selected={!p.interval && !customInterval}
                        onClick={() => {
                          setCustomInterval(false);
                          update({ interval: null });
                        }}
                      >
                        Auto · {autoInterval.work}/{autoInterval.rest}
                      </Chip>
                      {INTERVAL_PRESETS.map((i) => (
                        <Chip
                          key={`${i.work}-${i.rest}`}
                          selected={!customInterval && p.interval?.work === i.work && p.interval?.rest === i.rest}
                          onClick={() => {
                            setCustomInterval(false);
                            update({ interval: i });
                          }}
                        >
                          {i.work}/{i.rest}
                        </Chip>
                      ))}
                      <Chip
                        selected={customInterval}
                        onClick={() => {
                          setCustomInterval(true);
                          update({ interval: p.interval ?? autoInterval });
                        }}
                      >
                        Perso
                      </Chip>
                    </div>
                    {customInterval && p.interval && (
                      <div className="grid grid-cols-2 gap-2">
                        <StepperField
                          title="Effort"
                          value={p.interval.work}
                          min={10}
                          max={180}
                          step={5}
                          label="l'effort"
                          format={(v) => `${v} s`}
                          onChange={(work) => update({ interval: { ...p.interval!, work } })}
                        />
                        <StepperField
                          title="Repos"
                          value={p.interval.rest}
                          min={0}
                          max={120}
                          step={5}
                          label="le repos"
                          format={(v) => `${v} s`}
                          onChange={(rest) => update({ interval: { ...p.interval!, rest } })}
                        />
                      </div>
                    )}
                  </div>
                  {p.alternation && <p className="text-small text-text-tertiary">En mode alternance, les durées se règlent ci-dessous.</p>}
                </Field>

                <div className="border-t border-border/50">
                  <Toggle
                    checked={!!p.alternation}
                    onChange={toggleAlternation}
                    icon={<Repeat2 />}
                    label="Mode alternance"
                    hint="Un exercice A récurrent entre chaque exercice (ex. corde à sauter)."
                  />
                  {p.alternation && (
                    <div className="animate-enter space-y-4 pt-2">
                      <div>
                        <div className="mb-2 text-small font-medium text-text-secondary">Exercice A récurrent</div>
                        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 no-scrollbar">
                          {alternationCandidates.map((e) => {
                            const missing = e.equipment.some((q) => !p.equipment.includes(q));
                            return (
                              <Chip key={e.id} selected={p.alternation?.exerciseId === e.id} onClick={() => pickAlternate(e)}>
                                {e.name}
                                {missing && <span className="text-text-tertiary">+ matériel</span>}
                              </Chip>
                            );
                          })}
                        </div>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        {(
                          [
                            ["aDuration", "Durée A", 10, 120],
                            ["bDuration", "Durée B", 10, 120],
                            ["rest", "Repos", 0, 60],
                          ] as const
                        ).map(([key, label, min, max]) => (
                          <StepperField
                            key={key}
                            title={label}
                            value={p.alternation![key]}
                            min={min}
                            max={max}
                            step={5}
                            label={label}
                            format={(v) => <span className="text-body">{v} s</span>}
                            onChange={(v) => update({ alternation: { ...p.alternation!, [key]: v } })}
                          />
                        ))}
                      </div>
                      {altEx && (
                        <p className="text-small text-text-secondary">
                          {altEx.name} {p.alternation.aDuration} s → exercice {p.alternation.bDuration} s → {altEx.name.toLowerCase()}…
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>

          {error && (
            <div id="gen-error" className="animate-enter rounded-lg border border-danger/40 bg-danger/10 p-4">
              <div className="flex items-center gap-2 font-semibold text-danger">
                <AlertTriangle size={18} /> {error.message}
              </div>
              <ul className="mt-2 space-y-1 text-small text-text">
                {error.reasons.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
              {error.suggestions.length > 0 && (
                <div className="mt-4 flex flex-col gap-2">
                  {error.suggestions.map((s) => (
                    <Button key={s.label} size="sm" variant="secondary" align="start" onClick={() => applySuggestion(s.patch)}>
                      {s.label}
                    </Button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Récapitulatif (desktop) */}
        <aside className="hidden lg:sticky lg:top-8 lg:block">
          <Card padding="lg">
            <p className="eyebrow">Ta séance</p>
            <p className="mt-3 font-display text-metric font-bold tabular">
              {p.durationMin}
              <span className="ml-1 text-heading font-semibold text-text-secondary">min</span>
            </p>
            <dl className="mt-5 space-y-3 text-small">
              {(
                [
                  ["Intensité", INTENSITY_LABEL[p.intensity]],
                  ["Type", SESSION_TYPE_LABEL[p.sessionType]],
                  ["Format", format],
                  ["Matériel", `${p.equipment.length} élément${p.equipment.length > 1 ? "s" : ""}`],
                ] as const
              ).map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3">
                  <dt className="text-text-secondary">{k}</dt>
                  <dd className="text-right font-medium">{v}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-6">{generateButton("lg")}</div>
          </Card>
        </aside>
      </div>

      <div className="lg:hidden">
        <ActionBar>{generateButton("xl")}</ActionBar>
      </div>
    </Page>
  );
}
