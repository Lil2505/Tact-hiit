import { describe, expect, it } from "vitest";
import { toSnapshot } from "@/generator";
import { decodeWorkout, encodeWorkout, ShareDecodeError } from "@/lib/share-codec";
import type { Exercise } from "@/types/domain";
import { byId, gen, LIB } from "./helpers/fixtures";

const nativeIds = new Set(LIB.map((e) => e.id));

describe("Partage par lien", () => {
  it("reconstruit la séance à l'identique (structure, temps, noms accentués)", () => {
    const w = { ...gen({ seed: 3 }), name: "Séance « spéciale » été 💪" };
    const code = encodeWorkout(w, nativeIds);
    expect(code).toMatch(/^[A-Za-z0-9_-]+$/);
    const back = decodeWorkout(code, LIB);
    expect(back.name).toBe(w.name);
    expect(back.rounds).toBe(w.rounds);
    expect(back.roundRest).toBe(w.roundRest);
    expect(back.items.map((i) => [i.exerciseId, i.work, i.rest, i.role])).toEqual(w.items.map((i) => [i.exerciseId, i.work, i.rest, i.role]));
  });

  it("produit une séance importée indépendante (nouveaux identifiants)", () => {
    const w = gen({ seed: 4 });
    const back = decodeWorkout(encodeWorkout(w, nativeIds), LIB);
    expect(back.id).not.toBe(w.id);
    expect(back.items.every((it, i) => it.uid !== w.items[i].uid)).toBe(true);
  });

  it("embarque la fiche des exercices personnalisés inconnus du destinataire", () => {
    const custom: Exercise = { ...byId("burpees"), id: "perso-x", name: "Burpee perso", source: "custom" };
    const w = gen({ seed: 5 });
    w.items[0] = { ...w.items[0], exerciseId: custom.id, snapshot: toSnapshot(custom) };
    const back = decodeWorkout(encodeWorkout(w, nativeIds), LIB);
    expect(back.items[0].snapshot.name).toBe("Burpee perso");
    expect(back.items[0].snapshot.cardio).toBe(custom.cardio);
  });

  it("préserve la structure d'alternance", () => {
    const w = gen({ equipment: ["poids_du_corps", "corde"], alternation: { exerciseId: "corde-a-sauter", aDuration: 30, bDuration: 30, rest: 0 } });
    const back = decodeWorkout(encodeWorkout(w, nativeIds), LIB);
    expect(back.structure).toBe("alternance");
    expect(back.items.filter((i) => i.role === "alternate").length).toBeGreaterThan(0);
  });

  it("rejette un lien corrompu avec un message clair", () => {
    expect(() => decodeWorkout("pas-un-code", LIB)).toThrow(ShareDecodeError);
    expect(() => decodeWorkout("", LIB)).toThrow(ShareDecodeError);
  });
});
