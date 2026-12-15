"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { replaceItem } from "@/features/workout/operations";
import { countdownBeep, finishBeep, restStartBeep, unlockAudio, vibrate, workStartBeep } from "@/services/audio";
import { cancelSpeech, speak } from "@/services/speech";
import type { Exercise, Workout } from "@/types/domain";
import {
  buildTimeline,
  freeze,
  initialState,
  pause,
  remainingMs,
  resume,
  skipBack,
  skipForward,
  start,
  tick,
  type Phase,
  type PlayerEvent,
  type PlayerState,
} from "./engine";

export interface PlayerOptions {
  prepSec: number;
  sound: boolean;
  voice: boolean;
  countdown: boolean;
  vibrate: boolean;
}

const SESSION_KEY = "tacthiit:session";

interface StoredSession {
  workout: Workout;
  state: PlayerState;
  prepSec: number;
  savedAt: number;
}

export function readStoredSession(): StoredSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as StoredSession) : null;
  } catch {
    return null;
  }
}

function clearStoredSession() {
  localStorage.removeItem(SESSION_KEY);
}

/**
 * Pilote React du moteur de chronomètre.
 * La boucle d'affichage (requestAnimationFrame + intervalle de secours) ne fait que demander
 * au moteur « où en est-on à l'instant présent ? » : aucune dérive possible.
 */
export function usePlayer(initialWorkout: Workout, opts: PlayerOptions) {
  const [workout, setWorkout] = useState(initialWorkout);
  // Figé au démarrage : modifier le réglage pendant une séance ne doit pas décaler la chronologie.
  const [prepSec, setPrepSec] = useState(opts.prepSec);
  const timeline = useMemo(() => buildTimeline(workout, prepSec), [workout, prepSec]);
  const [state, setState] = useState<PlayerState>(initialState);
  const [now, setNow] = useState(() => Date.now());
  const [restorable] = useState<StoredSession | null>(() => {
    const s = readStoredSession();
    return s && s.workout.id === initialWorkout.id && s.state.status !== "finished" && s.state.status !== "idle" ? s : null;
  });

  const stateRef = useRef(state);
  const optsRef = useRef(opts);
  const lastSecRef = useRef<number | null>(null);
  const loggedRef = useRef(false);
  useEffect(() => {
    optsRef.current = opts;
  }, [opts]);

  const commit = useCallback((s: PlayerState) => {
    stateRef.current = s;
    setState(s);
  }, []);

  const nameAt = useCallback((i: number) => workout.items[i]?.snapshot.name ?? "", [workout]);

  /** Annonces sonores / vocales au début d'une phase. */
  const announce = useCallback(
    (phase: Phase, index: number) => {
      const o = optsRef.current;
      const prev = timeline[index - 1];
      if (phase.kind === "work") {
        if (o.sound) workStartBeep();
        if (o.vibrate) vibrate(180);
        if (o.voice && prev && prev.kind === "work") speak(nameAt(phase.itemIndex));
      } else if (phase.kind === "rest") {
        if (o.sound) restStartBeep();
        if (o.voice) speak(`Repos. Ensuite : ${nameAt(phase.itemIndex)}`);
      } else if (phase.kind === "roundRest") {
        if (o.sound) restStartBeep();
        if (o.vibrate) vibrate([120, 80, 120]);
        if (o.voice) speak(`Fin du round ${phase.round - 1}. Récupération. Ensuite : ${nameAt(phase.itemIndex)}`);
      } else if (phase.kind === "prep") {
        if (o.voice) speak(`Préparez-vous. Premier exercice : ${nameAt(phase.itemIndex)}`);
      }
    },
    [timeline, nameAt],
  );

  const handleEvents = useCallback(
    (events: PlayerEvent[]) => {
      if (events.some((e) => e.type === "finished")) {
        const o = optsRef.current;
        if (o.sound) finishBeep();
        if (o.vibrate) vibrate([200, 100, 200, 100, 400]);
        if (o.voice) speak("Séance terminée. Bravo !");
        return;
      }
      // Après un retour d'arrière-plan, plusieurs phases peuvent être franchies : on n'annonce que la dernière.
      const last = [...events].reverse().find((e) => e.type === "phase");
      if (last && last.type === "phase") announce(last.phase, last.phaseIndex);
    },
    [announce],
  );

  // Boucle d'horloge
  useEffect(() => {
    if (state.status !== "running") return;
    let raf = 0;
    let alive = true;
    let lastPaint = 0;
    const step = () => {
      const t = Date.now();
      const s = stateRef.current;
      const { state: s2, events } = tick(s, timeline, t);
      if (s2.status === "running" && optsRef.current.countdown && optsRef.current.sound) {
        const sec = Math.ceil(remainingMs(s2, timeline, t) / 1000);
        // Bip uniquement sur un passage « naturel » de seconde (pas lors d'un rattrapage).
        if (events.length === 0 && sec >= 1 && sec <= 3 && lastSecRef.current === sec + 1) countdownBeep();
        lastSecRef.current = sec;
      }
      if (events.length) handleEvents(events);
      if (s2 !== s) commit(s2);
      if (t - lastPaint >= 100 || s2 !== s) {
        lastPaint = t;
        setNow(t);
      }
    };
    const loop = () => {
      step();
      if (alive) raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    // requestAnimationFrame est suspendu en arrière-plan : l'intervalle maintient les signaux sonores autant que le navigateur le permet.
    const iv = setInterval(step, 500);
    const onVis = () => step();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      clearInterval(iv);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [state.status, timeline, handleEvents, commit]);

  // Sauvegarde pour reprise après interruption (rechargement, fermeture, appel…)
  useEffect(() => {
    if (state.status === "idle") return;
    const save = () => {
      if (stateRef.current.status === "finished") return clearStoredSession();
      const payload: StoredSession = {
        workout,
        state: freeze(stateRef.current, Date.now()),
        prepSec,
        savedAt: Date.now(),
      };
      localStorage.setItem(SESSION_KEY, JSON.stringify(payload));
    };
    save();
    const onHide = () => document.visibilityState === "hidden" && save();
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", save);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", save);
    };
  }, [state.status, state.phaseIndex, workout, prepSec]);

  // Fin de séance : journalisation unique
  const [finishedAt, setFinishedAt] = useState<number | null>(null);
  useEffect(() => {
    if (state.status === "finished" && !loggedRef.current) {
      loggedRef.current = true;
      clearStoredSession();
      setFinishedAt(Date.now());
    }
  }, [state.status]);

  useEffect(() => () => cancelSpeech(), []);

  const actions = useMemo(
    () => ({
      start: () => {
        unlockAudio();
        const t = Date.now();
        const s = start(timeline, t);
        lastSecRef.current = null;
        loggedRef.current = false;
        commit(s);
        setNow(t);
        if (timeline[0]) announce(timeline[0], 0);
      },
      restore: () => {
        if (!restorable) return;
        unlockAudio();
        setWorkout(restorable.workout);
        setPrepSec(restorable.prepSec);
        commit(restorable.state);
        setNow(Date.now());
      },
      togglePause: () => {
        unlockAudio();
        const t = Date.now();
        const s = stateRef.current;
        if (s.status === "running") {
          commit(pause(s, t));
          cancelSpeech();
        } else if (s.status === "paused") commit(resume(s, t));
        setNow(t);
      },
      next: () => {
        const t = Date.now();
        const { state: s2, events } = skipForward(stateRef.current, timeline, t);
        lastSecRef.current = null;
        commit(s2);
        handleEvents(events);
        setNow(t);
      },
      prev: () => {
        const t = Date.now();
        const { state: s2, events } = skipBack(stateRef.current, timeline, t);
        lastSecRef.current = null;
        commit(s2);
        handleEvents(events);
        setNow(t);
      },
      /** Pause et conservation de la session pour une reprise ultérieure. */
      suspend: () => {
        const s = stateRef.current;
        if (s.status === "running") commit(pause(s, Date.now()));
        cancelSpeech();
      },
      discard: () => {
        clearStoredSession();
        cancelSpeech();
      },
      replaceCurrent: (uid: string, ex: Exercise) => {
        setWorkout((w) => replaceItem(w, uid, ex));
      },
    }),
    [timeline, commit, announce, handleEvents, restorable],
  );

  return { workout, timeline, state, now, restorable, finishedAt, ...actions };
}
