import { describe, expect, it } from "vitest";
import {
  START_KEY, burn, burnTargets, mirraHeal, mirraHealTargets, poisonAtTurnEnd, availableAbilities,
  legalMoves, drawPile, shoot, maskOf, createPlayer, HEROES, type GameEvent,
} from "../index.ts";
import { K, playing, put } from "../test/fixtures.ts";

describe("Spálit spory", () => {
  it("běžný hrdina: 2 AB, jen vlastní dlaždice, Sporoměr −1, sláva 1× za tah", () => {
    const s = playing(["borek", "mirra", "zar"]);
    put(s, K(0, -1), "chodba", [3, 0], { infected: true });
    s.players.p1.pos = K(0, -1);
    s.spore = 4;
    expect(burnTargets(s, "p1")).toEqual([K(0, -1)]);
    expect(burn(s, "p1").ok).toBe(true);
    expect(s.turn!.ab).toBe(1);
    expect(s.spore).toBe(3);
    expect(s.players.p1.fame.spores).toBe(1);
    expect(s.board[K(0, -1)].infected).toBe(false);
  });

  it("bez spor nebo AB nejde, cizí dlaždici běžný hrdina nepálí", () => {
    const s = playing(["borek", "mirra", "zar"]);
    put(s, K(0, -1), "chodba", [3], { infected: true });
    expect(burn(s, "p1").ok).toBe(false);
    expect(burn(s, "p1", K(0, -1)).ok).toBe(false);
  });

  it("sláva za spory jen jednou za tah", () => {
    const s = playing(["zar", "mirra", "borek"]);
    put(s, K(0, -1), "chodba", [3], { infected: true });
    put(s, K(1, 0), "chodba", [5], { infected: true });
    burn(s, "p1", K(0, -1));
    burn(s, "p1", K(1, 0));
    expect(s.players.p1.fame.spores).toBe(1);
    expect(s.players.p1.stats.burned).toBe(2);
  });
});

describe("hrdinové", () => {
  it("Mirra začíná s Léčivým pylem", () => {
    expect(createPlayer("x", "X", 0, "mirra").spells).toEqual(["pyl"]);
    expect(createPlayer("x", "X", 0, "borek").spells).toEqual([]);
  });

  it("Mirra – Odvar: 1 AB, +1 život jinému hrdinovi na stejné dlaždici", () => {
    const s = playing(["mirra", "borek", "zar"]);
    s.players.p2.hp = 4;
    s.players.p3.pos = K(5, 5);
    expect(mirraHealTargets(s, "p1")).toEqual(["p2"]);
    expect(mirraHeal(s, "p1", "p2").ok).toBe(true);
    expect(s.players.p2.hp).toBe(5);
    expect(s.turn!.ab).toBe(2);
    expect(mirraHeal(s, "p1", "p3").ok).toBe(false);
  });

  it("Odvar neumí nikdo jiný a nevyléčí plně zdravého", () => {
    const s = playing(["borek", "mirra", "zar"]);
    expect(mirraHeal(s, "p1", "p2").ok).toBe(false);
    const s2 = playing(["mirra", "borek", "zar"]);
    expect(mirraHeal(s2, "p1", "p2").ok).toBe(false);
  });

  it("Borek – Mechová zbroj: na zamořené dlaždici nedostane jed", () => {
    const s = playing(["borek", "mirra", "zar"]);
    s.board[START_KEY].def = "chodba";
    s.board[START_KEY].infected = true;
    const ev: GameEvent[] = [];
    poisonAtTurnEnd(s, s.players.p1, ev);
    poisonAtTurnEnd(s, s.players.p2, ev);
    expect(s.players.p1.poison).toBe(0);
    expect(s.players.p2.poison).toBe(1);
  });

  it("Vesna – Foukačka: střela na sousední příšeru", () => {
    const s = playing(["vesna", "mirra", "zar"]);
    put(s, K(0, -1), "doupe", [3], { monster: "bedla" });
    expect(shoot(s, "p1", K(0, -1)).ok).toBe(true);
    expect(s.turn!.pending).toMatchObject({ kind: "combat", ranged: true });
  });

  it("Kamenec – Znalost chrámu: vybírá ze 2 dlaždic", () => {
    const s = playing(["kamenec", "mirra", "zar"]);
    s.piles.chodby = [{ def: "chodba", pattern: maskOf([0, 3]) }, { def: "rozcesti", pattern: maskOf([0, 2, 4]) }];
    drawPile(s, "p1", "chodby");
    expect(s.turn!.pending?.kind).toBe("chooseTile");
  });

  it("Žár – Plamenná dlaň: 1 AB a i sousední dlaždice", () => {
    const s = playing(["zar", "mirra", "borek"]);
    put(s, K(0, -1), "chodba", [3], { infected: true });
    put(s, K(1, 0), "chodba", [], { infected: true }); // sousední bez průchodu – Žár stejně dosáhne
    expect(burnTargets(s, "p1").sort()).toEqual([K(0, -1), K(1, 0)].sort());
    expect(burn(s, "p1", K(1, 0)).ok).toBe(true);
    expect(s.turn!.ab).toBe(2);
  });

  it("Šedka – Stín: projde kolem příšery", () => {
    const s = playing(["sedka", "mirra", "zar"]);
    put(s, K(0, -1), "doupe", [3, 0], { monster: "obr" });
    put(s, K(0, -2), "chodba", [3]);
    expect(legalMoves(s, "p1").has(K(0, -2))).toBe(true);
  });

  it("všech 6 hrdinů má schopnost s popisem", () => {
    for (const h of Object.values(HEROES)) {
      expect(h.ability.length).toBeGreaterThan(0);
      expect(h.abilityText.length).toBeGreaterThan(10);
    }
  });
});

describe("přehled schopností pro UI", () => {
  it("nabídne jen to, co jde teď použít", () => {
    const s = playing(["zar", "mirra", "borek"]);
    expect(availableAbilities(s, "p1")).toEqual([]);
    put(s, K(0, -1), "chodba", [3], { infected: true });
    expect(availableAbilities(s, "p1")).toEqual([{ kind: "burn", targets: [K(0, -1)], cost: 1 }]);
    expect(availableAbilities(s, "p2")).toEqual([]); // není na tahu
  });

  it("Šedka u truhly vidí paklíč", () => {
    const s = playing(["sedka", "mirra", "zar"]);
    s.board[START_KEY].chest = true;
    expect(availableAbilities(s, "p1")).toEqual([{ kind: "lockpick" }]);
  });
});
