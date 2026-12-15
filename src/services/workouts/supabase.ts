import type { SupabaseClient } from "@supabase/supabase-js";
import type { Workout, WorkoutItem } from "@/types/domain";
import type { WorkoutRepository } from "./repository";

/**
 * Adaptateur Supabase du dépôt de séances (tables `workouts` et `workout_items`,
 * voir supabase/migrations/0001_init.sql). Les règles RLS garantissent que chaque
 * utilisateur ne lit et n'écrit que ses propres séances.
 *
 * Non branché par défaut : l'application fonctionne en mode local tant qu'aucun projet
 * Supabase n'est configuré.
 */

interface WorkoutRow {
  id: string;
  user_id: string;
  name: string;
  structure: Workout["structure"];
  rounds: number;
  round_rest: number;
  favorite: boolean;
  params: Workout["params"];
  seed: number | null;
  imported_from: string | null;
  created_at: string;
  updated_at: string;
  workout_items?: ItemRow[];
}

interface ItemRow {
  id: string;
  workout_id: string;
  position: number;
  exercise_id: string;
  exercise_snapshot: WorkoutItem["snapshot"];
  work_sec: number;
  rest_sec: number;
  role: WorkoutItem["role"];
  locked: boolean;
  custom_timing: boolean;
}

function fromRow(r: WorkoutRow): Workout {
  return {
    id: r.id,
    name: r.name,
    structure: r.structure,
    rounds: r.rounds,
    roundRest: r.round_rest,
    favorite: r.favorite,
    params: r.params,
    seed: r.seed ?? undefined,
    importedFrom: r.imported_from ?? undefined,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    items: (r.workout_items ?? [])
      .sort((a, b) => a.position - b.position)
      .map((i) => ({
        uid: i.id,
        exerciseId: i.exercise_id,
        snapshot: i.exercise_snapshot,
        work: i.work_sec,
        rest: i.rest_sec,
        role: i.role,
        locked: i.locked,
        customTiming: i.custom_timing,
      })),
  };
}

export function supabaseWorkoutRepository(sb: SupabaseClient): WorkoutRepository {
  const userId = async () => {
    const { data } = await sb.auth.getUser();
    if (!data.user) throw new Error("Connexion requise pour synchroniser les séances.");
    return data.user.id;
  };

  return {
    async list() {
      const { data, error } = await sb
        .from("workouts")
        .select("*, workout_items(*)")
        .order("updated_at", { ascending: false });
      if (error) throw error;
      return (data as WorkoutRow[]).map(fromRow);
    },
    async get(id) {
      const { data, error } = await sb.from("workouts").select("*, workout_items(*)").eq("id", id).maybeSingle();
      if (error) throw error;
      return data ? fromRow(data as WorkoutRow) : null;
    },
    async save(w) {
      const uid = await userId();
      const { error } = await sb.from("workouts").upsert({
        id: w.id,
        user_id: uid,
        name: w.name,
        structure: w.structure,
        rounds: w.rounds,
        round_rest: w.roundRest,
        favorite: w.favorite,
        params: w.params,
        seed: w.seed ?? null,
        imported_from: w.importedFrom ?? null,
        created_at: w.createdAt,
        updated_at: w.updatedAt,
      });
      if (error) throw error;
      // Remplacement complet des éléments : simple et cohérent (une séance compte rarement plus de 30 éléments).
      const del = await sb.from("workout_items").delete().eq("workout_id", w.id);
      if (del.error) throw del.error;
      const rows: Omit<ItemRow, "id">[] = w.items.map((it, position) => ({
        workout_id: w.id,
        position,
        exercise_id: it.exerciseId,
        exercise_snapshot: it.snapshot,
        work_sec: it.work,
        rest_sec: it.rest,
        role: it.role,
        locked: !!it.locked,
        custom_timing: !!it.customTiming,
      }));
      const ins = await sb.from("workout_items").insert(rows);
      if (ins.error) throw ins.error;
      return w;
    },
    async remove(id) {
      const { error } = await sb.from("workouts").delete().eq("id", id);
      if (error) throw error;
    },
    async setFavorite(id, favorite) {
      const { error } = await sb.from("workouts").update({ favorite }).eq("id", id);
      if (error) throw error;
    },
  };
}
