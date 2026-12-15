import { describe, expect, it } from "vitest";
import * as ops from "@/features/workout/operations";
import { byId, gen } from "./helpers/fixtures";

describe("Opérations d'édition de séance", () => {
  const base = () => gen({ seed: 11, interval: { work: 40, rest: 15 } });

  it("remplacer un exercice conserve ses temps et le verrouille", () => {
    const w = ops.setItemTiming(base(), base().items[2].uid, { work: 55, rest: 20 });
    const uid = w.items[2].uid;
    const r = ops.replaceItem(w, uid, byId("dips"));
    const it = r.items[2];
    expect(it.exerciseId).toBe("dips");
    expect(it.snapshot.name).toBe("Dips");
    expect([it.work, it.rest]).toEqual([55, 20]);
    expect(it.locked).toBe(true);
    expect(it.uid).toBe(uid);
  });

  it("remplacer sans conserver les temps applique les nouveaux temps demandés", () => {
    const w = base();
    const r = ops.replaceItem(w, w.items[0].uid, byId("dips"), { keepTiming: false, work: 30, rest: 5 });
    expect([r.items[0].work, r.items[0].rest]).toEqual([30, 5]);
  });

  it("un changement global d'intervalle n'écrase pas les temps personnalisés sans confirmation", () => {
    let w = base();
    w = ops.setItemTiming(w, w.items[1].uid, { work: 60 });
    expect(ops.countCustomTimings(w)).toBe(1);
    const kept = ops.applyInterval(w, { work: 30 });
    expect(kept.items[1].work).toBe(60);
    expect(kept.items.filter((_, i) => i !== 1).every((i) => i.work === 30)).toBe(true);
    const forced = ops.applyInterval(w, { work: 30 }, { overrideCustom: true });
    expect(forced.items.every((i) => i.work === 30)).toBe(true);
    expect(ops.countCustomTimings(forced)).toBe(0);
  });

  it("déplace, ajoute et supprime des exercices", () => {
    const w = base();
    const [a, b] = w.items;
    const moved = ops.moveItem(w, a.uid, 1);
    expect(moved.items[0].uid).toBe(b.uid);
    expect(moved.items[1].uid).toBe(a.uid);
    const added = ops.addItem(w, byId("gainage"), { afterUid: a.uid });
    expect(added.items[1].exerciseId).toBe("gainage");
    expect(added.items[1].work).toBe(a.work);
    expect(added.items.length).toBe(w.items.length + 1);
    const removed = ops.removeItem(w, a.uid);
    expect(removed.items.find((i) => i.uid === a.uid)).toBeUndefined();
  });

  it("modifie rounds et récupération dans des bornes raisonnables", () => {
    const w = base();
    expect(ops.setRounds(w, 0).rounds).toBe(1);
    expect(ops.setRounds(w, 5).rounds).toBe(5);
    expect(ops.setRoundRest(w, -10).roundRest).toBe(0);
  });

  it("remplace tous les exercices A d'une alternance", () => {
    const w = gen({ equipment: ["poids_du_corps", "corde"], alternation: { exerciseId: "corde-a-sauter", aDuration: 30, bDuration: 30, rest: 0 } });
    const r = ops.replaceAllAlternates(w, byId("jumping-jacks"));
    expect(r.items.filter((i) => i.role === "alternate").every((i) => i.exerciseId === "jumping-jacks")).toBe(true);
    expect(r.params?.alternation?.exerciseId).toBe("jumping-jacks");
  });

  it("une copie (duplication / import) est totalement indépendante de l'original", () => {
    const w = base();
    const c = ops.cloneWorkout(w);
    expect(c.id).not.toBe(w.id);
    expect(c.items.every((it, i) => it.uid !== w.items[i].uid)).toBe(true);
    c.items[0].snapshot.name = "modifié";
    expect(w.items[0].snapshot.name).not.toBe("modifié");
  });

  it("détecte les modifications manuelles", () => {
    const w = base();
    expect(ops.hasManualChanges(w)).toBe(false);
    expect(ops.hasManualChanges(ops.toggleLock(w, w.items[0].uid))).toBe(true);
  });
});
