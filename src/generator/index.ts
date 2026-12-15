/**
 * Moteur de génération TACT'HIIT — API publique.
 * Module pur, sans dépendance à React ni au navigateur : testable et réutilisable côté serveur.
 */
export * from "./generate";
export * from "./duration";
export * from "./scoring";
export * from "./profiles";
export { createRng, randomSeed, softmaxPick, type Rng } from "./rng";
