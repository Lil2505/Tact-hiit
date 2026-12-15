"use client";

import { useWorkouts } from "@/stores/workouts";
import type { WorkoutRepository } from "./repository";

/** Implémentation locale du dépôt, adossée au store persistant (localStorage). */
export const localWorkoutRepository: WorkoutRepository = {
  async list() {
    return useWorkouts.getState().saved;
  },
  async get(id) {
    return useWorkouts.getState().saved.find((w) => w.id === id) ?? null;
  },
  async save(workout) {
    useWorkouts.getState().upsert(workout);
    return workout;
  },
  async remove(id) {
    useWorkouts.getState().remove(id);
  },
  async setFavorite(id, favorite) {
    const w = useWorkouts.getState().saved.find((x) => x.id === id);
    if (w && w.favorite !== favorite) useWorkouts.getState().toggleFavorite(id);
  },
};
