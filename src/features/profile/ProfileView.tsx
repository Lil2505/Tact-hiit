"use client";

import {
  Ban,
  BellRing,
  ChevronRight,
  Cloud,
  Download,
  HardDrive,
  Mic,
  MonitorSmartphone,
  ShieldCheck,
  Smartphone,
  Sun,
  Timer,
  Upload,
  Vibrate,
  Volume2,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { equipmentIcon } from "@/components/exercise/icons";
import { Page, PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, SectionHeader } from "@/components/ui/Card";
import { Segmented, SelectTile, Stepper, Toggle } from "@/components/ui/controls";
import { Input, Label } from "@/components/ui/Input";
import { ConfirmModal } from "@/components/ui/Modal";
import { toast } from "@/components/ui/toast";
import { INTENSITIES } from "@/data/taxonomy";
import { speechAvailable } from "@/services/speech";
import { isSupabaseConfigured } from "@/services/supabase/client";
import { useEquipmentList, useLibraryStore } from "@/stores/library";
import { useSettings } from "@/stores/settings";
import { useWorkouts } from "@/stores/workouts";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
}

function Section({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  return (
    <section className={className}>
      <SectionHeader title={title} />
      {children}
    </section>
  );
}

/** Groupe de réglages : lignes séparées dans une carte. */
function Group({ children }: { children: ReactNode }) {
  return <div className="divide-y divide-border/50 rounded-lg border border-border/50 bg-surface px-4">{children}</div>;
}

function LinkRow({ href, icon, title, hint }: { href: string; icon: ReactNode; title: string; hint?: string }) {
  return (
    <Link href={href} className="group flex min-h-14 items-center gap-3 py-3">
      <span className="shrink-0 text-text-secondary [&_svg]:size-5">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block font-medium">{title}</span>
        {hint && <span className="block text-small text-text-secondary">{hint}</span>}
      </span>
      <ChevronRight size={18} className="text-text-tertiary transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}

export function ProfileView() {
  const s = useSettings();
  const workouts = useWorkouts();
  const library = useLibraryStore();
  const equipmentList = useEquipmentList();
  const [installEvt, setInstallEvt] = useState<BeforeInstallPromptEvent | null>(null);
  const [resetOpen, setResetOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const standalone = typeof window !== "undefined" && window.matchMedia("(display-mode: standalone)").matches;
  const cloud = isSupabaseConfigured();

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstallEvt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  const setParams = (patch: Partial<typeof s.lastParams>) => s.set({ lastParams: { ...s.lastParams, ...patch } });
  const toggleEquipment = (id: string) => {
    const eq = s.lastParams.equipment;
    setParams({ equipment: eq.includes(id) ? eq.filter((e) => e !== id) : [...eq, id] });
  };

  const exportData = () => {
    const data = {
      app: "tacthiit",
      version: 1,
      exportedAt: new Date().toISOString(),
      workouts: workouts.saved,
      history: workouts.history,
      customExercises: library.customExercises,
      customEquipment: library.customEquipment,
      excludedExerciseIds: s.excludedExerciseIds,
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `tacthiit-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const importData = async (file: File) => {
    try {
      const data = JSON.parse(await file.text());
      if (data?.app !== "tacthiit") throw new Error();
      const known = new Set(workouts.saved.map((w) => w.id));
      (data.workouts ?? []).forEach((w: (typeof workouts.saved)[number]) => !known.has(w.id) && workouts.upsert(w));
      (data.customExercises ?? []).forEach((e: (typeof library.customExercises)[number]) => library.upsertCustom(e));
      (data.customEquipment ?? []).forEach((e: (typeof library.customEquipment)[number]) => library.addEquipment(e));
      toast("Données importées");
    } catch {
      toast("Fichier de sauvegarde invalide");
    }
  };

  const done = workouts.history.length;

  return (
    <Page width="lg">
      <PageHeader title="Profil" subtitle="Préférences, matériel et réglages" />

      <div className="space-y-8 lg:grid lg:grid-cols-2 lg:items-start lg:gap-10 lg:space-y-0">
        {/* Colonne 1 */}
        <div className="space-y-8">
          <Card padding="md" className="flex items-center gap-4">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-primary-dark font-display text-title text-primary">
              {(s.displayName || "T").slice(0, 1).toUpperCase()}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-display text-heading font-semibold">{s.displayName || "Athlète"}</p>
              <p className="text-small text-text-secondary tabular">
                {done} séance{done > 1 ? "s" : ""} réalisée{done > 1 ? "s" : ""} · {workouts.saved.length} enregistrée
                {workouts.saved.length > 1 ? "s" : ""}
              </p>
            </div>
          </Card>

          <Section title="Préférences">
            <div className="space-y-5">
              <Label label="Prénom" hint="facultatif">
                <Input value={s.displayName} onChange={(e) => s.set({ displayName: e.target.value })} placeholder="Ton prénom" maxLength={30} />
              </Label>
              <div className="space-y-2">
                <span className="block text-small font-medium text-text-secondary">Intensité par défaut</span>
                <Segmented value={s.lastParams.intensity} options={INTENSITIES} onChange={(intensity) => setParams({ intensity })} />
              </div>
              <Group>
                <LinkRow
                  href="/bibliotheque"
                  icon={<Ban />}
                  title="Exercices exclus"
                  hint={s.excludedExerciseIds.length === 0 ? "Aucun, à gérer depuis la bibliothèque" : `${s.excludedExerciseIds.length} exercice(s), à gérer depuis la bibliothèque`}
                />
              </Group>
            </div>
          </Section>

          <Section title="Matériel disponible">
            <p className="-mt-1 mb-3 text-small text-text-secondary">Sélectionné par défaut dans le générateur.</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {equipmentList.map((e) => {
                const Icon = equipmentIcon(e.id);
                return <SelectTile key={e.id} selected={s.lastParams.equipment.includes(e.id)} onClick={() => toggleEquipment(e.id)} icon={<Icon />} label={e.label} />;
              })}
            </div>
          </Section>
        </div>

        {/* Colonne 2 */}
        <div className="space-y-8">
          <Section title="Son et séance">
            <Group>
              <Toggle checked={s.sound} onChange={(sound) => s.set({ sound })} icon={<Volume2 />} label="Signaux sonores" hint="Changement de phase" />
              <Toggle checked={s.countdownBeeps} onChange={(countdownBeeps) => s.set({ countdownBeeps })} icon={<BellRing />} label="Bips de fin d'intervalle" hint="3, 2, 1…" />
              <Toggle
                checked={s.voice}
                onChange={(voice) => s.set({ voice })}
                icon={<Mic />}
                label="Annonce vocale"
                hint={speechAvailable() ? "Annonce du prochain exercice" : "Non disponible sur ce navigateur"}
              />
              <Toggle checked={s.vibrate} onChange={(vibrate) => s.set({ vibrate })} icon={<Vibrate />} label="Vibrations" hint="Sur les appareils compatibles" />
              <Toggle checked={s.keepAwake} onChange={(keepAwake) => s.set({ keepAwake })} icon={<Sun />} label="Garder l'écran allumé" hint="Si le navigateur le permet" />
              <div className="flex min-h-14 flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
                <span className="flex items-center gap-3">
                  <Timer size={20} className="shrink-0 text-text-secondary" />
                  <span>
                    <span className="block font-medium">Décompte de départ</span>
                    <span className="block text-small text-text-secondary">Avant le premier exercice</span>
                  </span>
                </span>
                <div className="ml-auto w-36 shrink-0">
                  <Stepper value={s.prepSeconds} min={0} max={30} step={5} label="le décompte" format={(v) => `${v} s`} onChange={(prepSeconds) => s.set({ prepSeconds })} />
                </div>
              </div>
            </Group>
          </Section>

          <Section title="Compte et données">
            <Group>
              <div className="flex items-start gap-3 py-4">
                {cloud ? <Cloud size={20} className="mt-0.5 shrink-0 text-primary" /> : <HardDrive size={20} className="mt-0.5 shrink-0 text-text-secondary" />}
                <div>
                  <p className="font-medium">{cloud ? "Synchronisation disponible" : "Mode local"}</p>
                  <p className="mt-0.5 text-small text-text-secondary">
                    {cloud
                      ? "Connecte-toi pour retrouver tes séances sur tous tes appareils."
                      : "Tes séances restent sur cet appareil, aucun compte n'est nécessaire. Pense à exporter une sauvegarde."}
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 py-3">
                <Button size="sm" icon={<Download size={16} />} onClick={exportData}>
                  Exporter
                </Button>
                <Button size="sm" icon={<Upload size={16} />} onClick={() => fileRef.current?.click()}>
                  Importer
                </Button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="application/json"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void importData(f);
                    e.target.value = "";
                  }}
                />
              </div>
              <div className="py-3">
                <Button variant="danger" size="sm" block onClick={() => setResetOpen(true)}>
                  Effacer toutes les données locales
                </Button>
              </div>
            </Group>
          </Section>

          <Section title="Application">
            <Group>
              {!standalone && (
                <div className="flex min-h-14 items-center justify-between gap-3 py-3">
                  <span className="flex items-center gap-3">
                    <Smartphone size={20} className="shrink-0 text-text-secondary" />
                    <span>
                      <span className="block font-medium">Installer TACT&apos;HIIT</span>
                      <span className="block text-small text-text-secondary">
                        {installEvt ? "Comme une application, avec accès hors ligne" : "Menu du navigateur › « Sur l'écran d'accueil »"}
                      </span>
                    </span>
                  </span>
                  {installEvt && (
                    <Button size="sm" variant="primary" onClick={() => installEvt.prompt().then(() => setInstallEvt(null))}>
                      Installer
                    </Button>
                  )}
                </div>
              )}
              {standalone && (
                <div className="flex min-h-14 items-center gap-3 py-3 text-small text-text-secondary">
                  <MonitorSmartphone size={20} /> Application installée, disponible hors ligne.
                </div>
              )}
              <LinkRow href="/admin" icon={<ShieldCheck />} title="Administration de la bibliothèque" />
            </Group>
          </Section>

          <p className="text-center text-small text-text-tertiary">TACT&apos;HIIT · version 0.1</p>
        </div>
      </div>

      <ConfirmModal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Tout effacer ?"
        message="Séances, historique, exercices personnalisés et réglages seront supprimés de cet appareil. Exporte une sauvegarde avant si besoin."
        actions={
          <>
            <Button
              variant="danger"
              size="lg"
              onClick={() => {
                ["tacthiit:workouts", "tacthiit:library", "tacthiit:settings", "tacthiit:session"].forEach((k) => localStorage.removeItem(k));
                // Rechargement complet volontaire : réinitialise aussi les stores en mémoire.
                // eslint-disable-next-line @next/next/no-location-assign-relative-destination
                window.location.href = "/";
              }}
            >
              Effacer définitivement
            </Button>
            <Button variant="tertiary" onClick={() => setResetOpen(false)}>
              Annuler
            </Button>
          </>
        }
      />
    </Page>
  );
}
