"use client";

import { ChevronRight, RotateCcw, Sparkles, Zap } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Logo } from "@/components/brand/Logo";
import { Page } from "@/components/layout/PageHeader";
import { ButtonLink } from "@/components/ui/Button";
import { Card, SectionHeader } from "@/components/ui/Card";
import { toast } from "@/components/ui/toast";
import { WorkoutCard } from "@/components/workout/WorkoutCard";
import { INTENSITY_LABEL, SESSION_TYPE_LABEL } from "@/data/taxonomy";
import { useGenerate } from "@/features/generator/useGenerate";
import { useSettings } from "@/stores/settings";
import { useWorkouts } from "@/stores/workouts";

function greeting(hour: number) {
  if (hour < 5) return "Bonne nuit";
  if (hour < 12) return "Bonjour";
  if (hour < 18) return "Bon après-midi";
  return "Bonsoir";
}

export function HomeView() {
  const router = useRouter();
  const saved = useWorkouts((s) => s.saved);
  const draft = useWorkouts((s) => s.draft);
  const history = useWorkouts((s) => s.history);
  const setDraft = useWorkouts((s) => s.setDraft);
  const lastParams = useSettings((s) => s.lastParams);
  const name = useSettings((s) => s.displayName);
  const generate = useGenerate();
  const [now] = useState(() => new Date());

  const favorites = saved.filter((w) => w.favorite).slice(0, 3);
  const recent = [...saved].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).filter((w) => !w.favorite).slice(0, 3);
  const thisWeek = history.filter((h) => now.getTime() - Date.parse(h.completedAt) < 7 * 864e5).length;

  const quickGenerate = () => {
    const r = generate(lastParams);
    if (!r.ok) {
      toast(r.error.message);
      router.push("/generer");
      return;
    }
    setDraft(r.workout, { warnings: r.warnings });
    router.push("/seance");
  };

  return (
    <Page width="lg">
      <div className="flex items-center justify-between pt-1 lg:hidden">
        <Logo size="sm" />
      </div>

      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-12">
        {/* Accroche + action principale */}
        <section className="pb-8 pt-10 lg:pt-4">
          <p className="text-body text-text-secondary">
            {greeting(now.getHours())}
            {name ? `, ${name}` : ""}
            {thisWeek > 0 && (
              <>
                {" "}
                · <span className="text-text">{thisWeek}</span> séance{thisWeek > 1 ? "s" : ""} cette semaine
              </>
            )}
          </p>
          <h1 className="mt-3 text-display">
            Tu choisis.
            <br />
            On construit.
            <br />
            <span className="text-primary">Tu t&apos;entraînes.</span>
          </h1>

          <ButtonLink href="/generer" variant="primary" size="xl" block className="mt-8 shadow-primary" icon={<Zap size={22} fill="currentColor" />}>
            GÉNÉRER MA SÉANCE
          </ButtonLink>

          <div className="mt-3 space-y-2">
            <Card padding="none" interactive>
              <button type="button" onClick={quickGenerate} className="flex w-full items-center gap-3 px-4 py-3.5 text-left">
                <Sparkles size={20} className="shrink-0 text-text-secondary" />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">Séance express</span>
                  <span className="block truncate text-small text-text-secondary">
                    {lastParams.alternation ? "Alternance" : SESSION_TYPE_LABEL[lastParams.sessionType]} · {INTENSITY_LABEL[lastParams.intensity]} ·{" "}
                    {lastParams.durationMin} min
                  </span>
                </span>
                <ChevronRight size={18} className="shrink-0 text-text-tertiary" />
              </button>
            </Card>
            {draft && (
              <Card padding="none" interactive>
                <Link href="/seance" className="flex items-center gap-3 px-4 py-3.5">
                  <RotateCcw size={20} className="shrink-0 text-text-secondary" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-small text-text-secondary">Reprendre la préparation</span>
                    <span className="block truncate font-semibold">{draft.name}</span>
                  </span>
                  <ChevronRight size={18} className="shrink-0 text-text-tertiary" />
                </Link>
              </Card>
            )}
          </div>
        </section>

        {/* Séances */}
        <div className="space-y-8 lg:pt-4">
          {favorites.length > 0 && (
            <section>
              <SectionHeader title="Favoris" />
              <div className="space-y-2">
                {favorites.map((w) => (
                  <WorkoutCard key={w.id} workout={w} compact onOpen={() => router.push(`/entrainement?id=${w.id}`)} />
                ))}
              </div>
            </section>
          )}
          <section>
            <SectionHeader
              title="Dernières séances"
              action={
                saved.length > 0 && (
                  <Link href="/seances" className="text-small font-medium text-primary hover:text-primary-hover">
                    Tout voir
                  </Link>
                )
              }
            />
            {recent.length === 0 && favorites.length === 0 ? (
              <p className="rounded-lg border border-dashed border-border px-4 py-8 text-center text-small text-text-secondary">
                Tes séances enregistrées apparaîtront ici, prêtes à être relancées.
              </p>
            ) : recent.length === 0 ? (
              <p className="text-small text-text-tertiary">Toutes tes séances sont en favoris.</p>
            ) : (
              <div className="space-y-2">
                {recent.map((w) => (
                  <WorkoutCard key={w.id} workout={w} compact onOpen={() => router.push(`/entrainement?id=${w.id}`)} />
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </Page>
  );
}
