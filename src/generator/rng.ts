/**
 * Générateur pseudo-aléatoire à graine (mulberry32).
 * Une même graine produit toujours la même suite : indispensable pour des tests reproductibles.
 */
export interface Rng {
  /** Nombre dans [0, 1). */
  next(): number;
  /** Entier dans [0, max). */
  int(max: number): number;
  readonly seed: number;
}

export function createRng(seed: number): Rng {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return { next, int: (max) => Math.floor(next() * max), seed: seed >>> 0 };
}

export function randomSeed(): number {
  return Math.floor(Math.random() * 0xffffffff) >>> 0;
}

/**
 * Tirage pondéré par softmax : les meilleurs scores sont favorisés sans être systématiques.
 * Plus la température est basse, plus le choix est déterministe.
 */
export function softmaxPick<T>(rng: Rng, items: T[], scores: number[], temperature: number): T {
  if (items.length === 0) throw new Error("softmaxPick: liste vide");
  const max = Math.max(...scores);
  const t = Math.max(temperature, 1e-3);
  const weights = scores.map((s) => Math.exp((s - max) / t));
  const total = weights.reduce((a, b) => a + b, 0);
  let r = rng.next() * total;
  for (let i = 0; i < items.length; i++) {
    r -= weights[i];
    if (r <= 0) return items[i];
  }
  return items[items.length - 1];
}
