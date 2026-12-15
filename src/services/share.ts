"use client";

import { NATIVE_EXERCISES } from "@/data/exercises";
import { decodeWorkout, encodeWorkout } from "@/lib/share-codec";
import { getSupabase } from "@/services/supabase/client";
import type { Exercise, Workout } from "@/types/domain";

/**
 * Partage de séances.
 *
 * Étape 1 (actuelle) : la séance est encodée dans le lien lui-même (`/partage#s=…`).
 *   → aucun serveur, aucun compte, fonctionne hors ligne ; le fragment (#) n'est jamais envoyé au serveur.
 * Étape 2 (Supabase configuré) : la séance est publiée dans `shared_workouts` et le lien porte
 *   un identifiant court (`/partage?id=…`), lisible sans compte grâce à une règle RLS dédiée.
 *   En cas d'échec réseau, on retombe automatiquement sur le lien autonome.
 */

const nativeIds = new Set(NATIVE_EXERCISES.map((e) => e.id));

export function buildLocalShareUrl(w: Workout, origin = window.location.origin): string {
  return `${origin}/partage#s=${encodeWorkout(w, nativeIds)}`;
}

export async function createShareLink(w: Workout): Promise<string> {
  const sb = getSupabase();
  if (sb) {
    try {
      const code = encodeWorkout(w, nativeIds);
      const { data, error } = await sb.from("shared_workouts").insert({ payload: code, name: w.name }).select("slug").single();
      if (!error && data?.slug) return `${window.location.origin}/partage?id=${data.slug}`;
    } catch {
      /* repli sur le lien autonome */
    }
  }
  return buildLocalShareUrl(w);
}

export async function resolveSharedWorkout(
  location: { hash: string; search: string },
  library: Exercise[],
): Promise<Workout | null> {
  const hash = new URLSearchParams(location.hash.replace(/^#/, ""));
  const code = hash.get("s");
  if (code) return decodeWorkout(code, library);
  const id = new URLSearchParams(location.search).get("id");
  if (id) {
    const sb = getSupabase();
    if (!sb) throw new Error("Ce lien nécessite une connexion au service de partage.");
    const { data, error } = await sb.from("shared_workouts").select("payload").eq("slug", id).maybeSingle();
    if (error || !data) throw new Error("Séance partagée introuvable ou expirée.");
    return decodeWorkout(data.payload as string, library);
  }
  return null;
}

/** Ouvre la feuille de partage native si disponible, sinon copie le lien. */
export async function shareOrCopy(url: string, title: string): Promise<"shared" | "copied" | "failed"> {
  try {
    if (navigator.share) {
      await navigator.share({ title: `TACT'HIIT — ${title}`, text: `Ma séance « ${title} » sur TACT'HIIT`, url });
      return "shared";
    }
  } catch (e) {
    if ((e as Error).name === "AbortError") return "failed";
  }
  try {
    await navigator.clipboard.writeText(url);
    return "copied";
  } catch {
    return "failed";
  }
}
