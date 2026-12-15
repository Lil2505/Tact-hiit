/**
 * Signaux sonores via Web Audio (aucun fichier à charger : fonctionne hors ligne).
 * Le contexte audio doit être « déverrouillé » par un geste utilisateur (bouton Démarrer).
 */
let ctx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
  }
  return ctx;
}

export function unlockAudio(): void {
  const c = getCtx();
  if (c && c.state === "suspended") void c.resume();
}

export function beep(freq = 880, durationMs = 120, volume = 0.25): void {
  const c = getCtx();
  if (!c) return;
  if (c.state === "suspended") void c.resume();
  const t = c.currentTime;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = "sine";
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(volume, t + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + durationMs / 1000);
  osc.connect(gain).connect(c.destination);
  osc.start(t);
  osc.stop(t + durationMs / 1000 + 0.02);
}

/** Décompte (3, 2, 1). */
export const countdownBeep = () => beep(660, 110, 0.22);
/** Début d'effort : signal aigu et long. */
export const workStartBeep = () => {
  beep(1046, 160, 0.3);
  setTimeout(() => beep(1318, 260, 0.3), 170);
};
/** Début de récupération : signal grave. */
export const restStartBeep = () => beep(440, 300, 0.25);
/** Fin de séance. */
export const finishBeep = () => {
  [784, 988, 1175, 1568].forEach((f, i) => setTimeout(() => beep(f, 200, 0.28), i * 160));
};

export function vibrate(pattern: number | number[]): void {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate(pattern);
}
