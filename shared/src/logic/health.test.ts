import { describe, expect, it } from "vitest";
import {
  START_KEY, rest, canRest, applyTurnStart, addPoison, damage, heal, fall, nearestSafe, move, drawPile,
  castSpell, maskOf, RULES, type GameEvent,
} from "../index.ts";
import { K, forceRolls, playing, put } from "../test/fixtures.ts";

describe("odpočinek", () => {
  it("mimo svatyni: 2 AB, +1 život, −1 jed", () => {
    const s = playing(["borek", "mirra", "zar"]);
    put(s, K(0, -1), "chodba", [3]);
    const p = s.players.p1;
    p.pos = K(0, -1); p.hp = 3; p.poison = 2; p.curse = "roots";
    expect(rest(s, "p1").ok).toBe(true);
    expect([p.hp, p.poison, p.curse, s.turn!.ab]).toEqual([4, 1, "roots", 1]);
  });

  it("na svatyni: +2 životy, pryč jed i kletba", () => {
    const s = playing(["borek", "mirra", "zar"]);
    put(s, K(0, -1), "svatyne", [3]);
    const p = s.players.p1;
    p.pos = K(0, -1); p.hp = 3; p.poison = 3; p.curse = "hands";
    rest(s, "p1");
    expect([p.hp, p.poison, p.curse]).toEqual([5, 0, null]);
  });

  it("Mirra léčí o 1 víc", () => {
    const s = playing(["mirra", "borek", "zar"]);
    put(s, K(0, -1), "svatyne", [3]);
    const p = s.players.p1;
    p.hp = 1;
    rest(s, "p1");
    expect(p.hp).toBe(3);
    s.turn!.ab = 3;
    p.pos = K(0, -1);
    rest(s, "p1");
    expect(p.hp).toBe(6);
  });

  it("nepřeléčí přes maximum a bez 2 AB nejde", () => {
    const s = playing(["borek", "mirra", "zar"]);
    rest(s, "p1");
    expect(s.players.p1.hp).toBe(7);
    expect(canRest(s, "p1")).toBe(false);
    expect(rest(s, "p1").ok).toBe(false);
  });
});

describe("jed a kletby", () => {
  it("max 3 jedy, místo 4. kletba; nová kletba nahradí starou", () => {
    const s = playing(["borek", "mirra", "zar"]);
    const p = s.players.p1;
    const ev: GameEvent[] = [];
    for (let i = 0; i < 3; i++) addPoison(s, p, ev);
    expect(p.poison).toBe(3);
    expect(p.curse).toBeNull();
    addPoison(s, p, ev);
    expect(p.poison).toBe(3);
    expect(p.curse).not.toBeNull();
    const seen = new Set<string>();
    for (let i = 0; i < 50; i++) { addPoison(s, p, ev); seen.add(p.curse!); }
    expect(seen).toEqual(new Set(["roots", "hands", "mist"]));
  });

  it("kletby blokují: Kořeny = pohyb 2 AB, Ruce = kouzla, Mlha = průzkum", () => {
    const s = playing(["mirra", "borek", "zar"]);
    put(s, K(0, -1), "chodba", [3, 0]);
    const p = s.players.p1;
    p.curse = "mist";
    s.piles.saly = [{ def: "pokladnice", pattern: maskOf([0]) }];
    expect(drawPile(s, "p1", "saly").ok).toBe(false);
    p.curse = "hands";
    expect(castSpell(s, "p1", "pyl").ok).toBe(false);
    p.curse = "roots";
    move(s, "p1", K(0, -1));
    expect(s.turn!.ab).toBe(1);
  });
});

describe("začátek tahu", () => {
  it("jed: hod 1–2 = −1 život", () => {
    const s = playing(["borek", "mirra", "zar"]);
    s.players.p1.poison = 1;
    forceRolls(s, [2]);
    applyTurnStart(s, "p1");
    expect(s.players.p1.hp).toBe(6);
    forceRolls(s, [3]);
    applyTurnStart(s, "p1");
    expect(s.players.p1.hp).toBe(6);
  });

  it("bez jedu se nehází", () => {
    const s = playing(["borek", "mirra", "zar"]);
    const seed = s.rng.seed;
    applyTurnStart(s, "p1");
    expect(s.rng.seed).toBe(seed);
  });

  it("omráčení: tah se vynechá a omráčení zmizí", () => {
    const s = playing(["borek", "mirra", "zar"]);
    s.players.p1.stunned = true;
    expect(applyTurnStart(s, "p1").skip).toBe(true);
    expect(s.players.p1.stunned).toBe(false);
    expect(applyTurnStart(s, "p1").skip).toBe(false);
  });

  it("pád na jed = vynechá tah", () => {
    const s = playing(["borek", "mirra", "zar"]);
    s.players.p1.poison = 2;
    s.players.p1.hp = 1;
    forceRolls(s, [1]);
    const r = applyTurnStart(s, "p1");
    expect(r.skip).toBe(true);
    expect(s.players.p1.hp).toBe(4); // ceil(7/2)
    expect(s.players.p1.poison).toBe(0);
    expect(s.players.p1.stunned).toBe(false); // omráčení „spotřebované“ právě tímto tahem
  });
});

describe("pád a oživení", () => {
  it("objeví se na nejbližší svatyni, ne na Bráně", () => {
    const s = playing(["borek", "mirra", "zar"]);
    put(s, K(0, -1), "chodba", [3, 0]);
    put(s, K(0, -2), "chodba", [3, 0]);
    put(s, K(0, -3), "svatyne", [3]);
    expect(nearestSafe(s, K(0, -2))).toBe(K(0, -3));
    expect(nearestSafe(s, K(0, -1))).toBe(START_KEY);
  });

  it("pád: půlka životů nahoru, bez jedu a kletby, omráčený, Sporoměr +1, předměty zůstanou", () => {
    const s = playing(["vesna", "mirra", "zar"]);
    put(s, K(0, -1), "chodba", [3]);
    const p = s.players.p1;
    p.pos = K(0, -1); p.poison = 2; p.curse = "roots"; p.spells = ["jiskra", "vitr"]; p.weapons = ["srp"];
    p.relics = ["amulet"];
    const ev: GameEvent[] = [];
    damage(s, p, 99, "test", ev);
    expect(p.hp).toBe(3);
    expect([p.poison, p.curse, p.stunned, p.pos]).toEqual([0, null, true, START_KEY]);
    expect(p.weapons).toEqual(["srp"]);
    expect(p.relics).toEqual(["amulet"]);
    expect(s.board[K(0, -1)].items).toEqual(["jiskra", "vitr"]);
    expect(s.spore).toBe(1);
    expect(ev.map((e) => e.type)).toEqual(["damage", "fall"]);
  });

  it("pád při Sporoměru 11 ukončí hru prohrou", () => {
    const s = playing(["borek", "mirra", "zar"]);
    s.spore = RULES.sporeMax - 1;
    fall(s, s.players.p1, []);
    expect(s.result).toEqual({ kind: "loss" });
  });

  it("heal vrací skutečně vyléčené", () => {
    const s = playing(["borek", "mirra", "zar"]);
    s.players.p1.hp = 6;
    expect(heal(s.players.p1, 3, [])).toBe(1);
  });
});
