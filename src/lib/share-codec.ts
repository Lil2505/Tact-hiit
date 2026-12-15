import { snapshotToExercise, toSnapshot } from "@/generator";
import { newId } from "@/lib/ids";
import type { Exercise, ExerciseSnapshot, ItemRole, Workout } from "@/types/domain";

/**
 * Encodage compact d'une séance dans un lien (partage sans serveur ni compte).
 * Format v1 : JSON minimal → UTF-8 → base64url.
 * Les exercices natifs sont référencés par identifiant stable ; les exercices personnalisés
 * (inconnus du destinataire) embarquent leur fiche complète.
 */

interface PayloadV1 {
  v: 1;
  n: string;
  r: number;
  rr: number;
  s: "c" | "a";
  /** [exerciseId, work, rest, role(0 main | 1 alternate), nom] */
  i: [string, number, number, 0 | 1, string][];
  /** Fiches des exercices non natifs. */
  x?: ExerciseSnapshot[];
}

function toBase64Url(bytes: Uint8Array): string {
  let bin = "";
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(s: string): Uint8Array {
  const b64 = s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4);
  const bin = atob(b64);
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

export function encodeWorkout(w: Workout, nativeIds: Set<string>): string {
  const custom = new Map<string, ExerciseSnapshot>();
  for (const it of w.items) if (!nativeIds.has(it.exerciseId)) custom.set(it.exerciseId, it.snapshot);
  const payload: PayloadV1 = {
    v: 1,
    n: w.name,
    r: w.rounds,
    rr: w.roundRest,
    s: w.structure === "alternance" ? "a" : "c",
    i: w.items.map((it) => [it.exerciseId, it.work, it.rest, it.role === "alternate" ? 1 : 0, it.snapshot.name]),
    ...(custom.size ? { x: [...custom.values()] } : {}),
  };
  return toBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
}

export class ShareDecodeError extends Error {}

/** Reconstruit une séance indépendante (nouveaux identifiants) à partir d'un code de partage. */
export function decodeWorkout(code: string, library: Exercise[]): Workout {
  let payload: PayloadV1;
  try {
    payload = JSON.parse(new TextDecoder().decode(fromBase64Url(code)));
  } catch {
    throw new ShareDecodeError("Lien de partage illisible ou incomplet.");
  }
  if (payload?.v !== 1 || !Array.isArray(payload.i) || payload.i.length === 0) {
    throw new ShareDecodeError("Format de séance partagée non reconnu.");
  }
  const embedded = new Map((payload.x ?? []).map((s) => [s.id, s]));
  const now = new Date().toISOString();
  return {
    id: newId("w"),
    name: String(payload.n || "Séance partagée").slice(0, 80),
    createdAt: now,
    updatedAt: now,
    favorite: false,
    structure: payload.s === "a" ? "alternance" : "circuit",
    rounds: clampInt(payload.r, 1, 20, 3),
    roundRest: clampInt(payload.rr, 0, 600, 45),
    params: null,
    items: payload.i.map(([id, work, rest, role, name]) => {
      const ex = library.find((e) => e.id === id);
      const snap = ex ? toSnapshot(ex) : (embedded.get(id) ?? unknownSnapshot(id, name));
      return {
        uid: newId("it"),
        exerciseId: id,
        snapshot: snap,
        work: clampInt(work, 5, 600, 40),
        rest: clampInt(rest, 0, 600, 15),
        role: (role === 1 ? "alternate" : "main") as ItemRole,
        locked: true,
      };
    }),
  };
}

function unknownSnapshot(id: string, name: string): ExerciseSnapshot {
  return toSnapshot(
    snapshotToExercise({
      id,
      name: String(name || "Exercice"),
      description: "Exercice importé depuis une séance partagée.",
      category: "full_body",
      primaryMuscles: [],
      secondaryMuscles: [],
      cardio: 3,
      impact: 2,
      difficulty: 3,
      fatigue: 3,
      equipment: ["poids_du_corps"],
      pattern: "complexe",
      source: "custom",
    }),
  );
}

function clampInt(v: unknown, min: number, max: number, fallback: number): number {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
}
