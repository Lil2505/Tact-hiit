import type { Workout } from "@/types/domain";

/**
 * Contrat de persistance des séances.
 * - `localWorkoutRepository` : implémentation par défaut (navigateur, hors ligne, sans compte).
 * - `supabaseWorkoutRepository` : implémentation distante pour un utilisateur connecté.
 * L'interface reste volontairement minimale pour permettre une synchronisation ultérieure
 * (local d'abord, puis envoi vers Supabase quand l'utilisateur se connecte).
 */
export interface WorkoutRepository {
  list(): Promise<Workout[]>;
  get(id: string): Promise<Workout | null>;
  save(workout: Workout): Promise<Workout>;
  remove(id: string): Promise<void>;
  setFavorite(id: string, favorite: boolean): Promise<void>;
}
