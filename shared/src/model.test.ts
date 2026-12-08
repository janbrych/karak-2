import { describe, expect, it } from "vitest";
import {
  HEROES, HERO_IDS, MONSTERS, WEAPONS, SPELLS, RELICS, TILES, RULES, fullTileCards,
  hexKey, parseKey, neighbor, opposite, edgeBetween, maskOf, edgesOf, rotateMask, rotationsWithEdge,
  hexDistance, EDGES, ORIGIN, createRng, d6, shuffle, next, emptyFame, totalFame, startGame,
} from "./index.ts";

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

describe("obsah hry odpovídá docs/PRAVIDLA.md", () => {
  it("6 hrdinů s životy a schopností", () => {
    expect(HERO_IDS).toHaveLength(6);
    expect(HEROES.mirra.hp).toBe(6);
    expect(HEROES.borek.hp).toBe(7);
    expect(HEROES.vesna.hp).toBe(5);
    expect(HEROES.kamenec.hp).toBe(7);
    expect(HEROES.zar.hp).toBe(6);
    expect(HEROES.sedka.hp).toBe(5);
    expect(HEROES.mirra.startSpells).toEqual(["pyl"]);
    for (const h of Object.values(HEROES)) expect(h.strength).toBe(0);
  });

  it("18 žetonů příšer, síly 5–11", () => {
    expect(sum(Object.values(MONSTERS).map((m) => m.count))).toBe(18);
    const s = Object.values(MONSTERS).map((m) => m.strength);
    expect(Math.min(...s)).toBe(5);
    expect(Math.max(...s)).toBe(11);
  });

  it("31 pokladů: 11 zbraní, 12 kouzel, 8 relikvií", () => {
    const w = sum(Object.values(WEAPONS).map((x) => x.count));
    const sp = sum(Object.values(SPELLS).map((x) => x.count));
    const r = sum(Object.values(RELICS).map((x) => x.count));
    expect([w, sp, r]).toEqual([11, 12, 8]);
    expect(w + sp + r).toBe(31);
  });

  it("63 dlaždic + Brána (55 původních + 4 háje + 4 potoky)", () => {
    const all = sum(Object.values(TILES).map((t) => t.count));
    expect(all).toBe(64);
    expect(fullTileCards()).toHaveLength(62); // bez Brány a Srdce
  });

  it("průchody dlaždic odpovídají tabulce", () => {
    const counts = (id: keyof typeof TILES) => TILES[id].patterns.map((p) => edgesOf(p).length);
    expect(counts("chodba").every((c) => c === 2)).toBe(true);
    expect(counts("rozcesti").every((c) => c === 3)).toBe(true);
    expect(counts("sin").every((c) => c === 4)).toBe(true);
    expect(counts("brana")).toEqual([6]);
    expect(counts("srdce")).toEqual([1]);
  });

  it("balíček jde zmenšit na každý počet hráčů", () => {
    const cards = fullTileCards();
    const fixed = cards.filter((c) => !TILES[c.def].removable).length;
    for (const n of [2, 3, 4, 5]) {
      expect(RULES.deckByPlayers[n]).toBeGreaterThanOrEqual(fixed);
      expect(RULES.deckByPlayers[n]).toBeLessThanOrEqual(cards.length);
    }
  });
});

describe("hex mřížka", () => {
  it("klíč tam a zpět", () => {
    expect(parseKey(hexKey({ q: -3, r: 7 }))).toEqual({ q: -3, r: 7 });
  });

  it("6 různých sousedů ve vzdálenosti 1", () => {
    const keys = new Set(EDGES.map((e) => hexKey(neighbor(ORIGIN, e))));
    expect(keys.size).toBe(6);
    for (const e of EDGES) expect(hexDistance(ORIGIN, neighbor(ORIGIN, e))).toBe(1);
  });

  it("protější hrana vede zpět", () => {
    for (const e of EDGES) {
      const n = neighbor(ORIGIN, e);
      expect(neighbor(n, opposite(e))).toEqual(ORIGIN);
      expect(edgeBetween(ORIGIN, n)).toBe(e);
      expect(edgeBetween(n, ORIGIN)).toBe(opposite(e));
    }
  });

  it("otáčení masky", () => {
    const m = maskOf([0, 3]);
    expect(edgesOf(rotateMask(m, 1))).toEqual([1, 4]);
    expect(rotateMask(m, 6)).toBe(m);
    expect(rotateMask(maskOf([5]), 1)).toBe(maskOf([0]));
    expect(rotateMask(maskOf([0]), -1)).toBe(maskOf([5]));
  });

  it("natočení s průchodem na vstupní hraně", () => {
    expect(rotationsWithEdge(maskOf([0]), 4)).toEqual([4]);
    expect(rotationsWithEdge(maskOf([0, 3]), 1)).toEqual([1, 4]);
    expect(rotationsWithEdge(maskOf([0, 1, 2, 3, 4, 5]), 2)).toHaveLength(6);
  });
});

describe("náhoda", () => {
  it("stejný seed = stejné hody", () => {
    const a = createRng(42);
    const b = createRng(42);
    const ra = Array.from({ length: 20 }, () => d6(a));
    const rb = Array.from({ length: 20 }, () => d6(b));
    expect(ra).toEqual(rb);
    expect(ra.every((x) => x >= 1 && x <= 6)).toBe(true);
  });

  it("k6 je zhruba rovnoměrná", () => {
    const rng = createRng(7);
    const c = [0, 0, 0, 0, 0, 0];
    for (let i = 0; i < 60000; i++) c[d6(rng) - 1]++;
    for (const x of c) expect(Math.abs(x - 10000)).toBeLessThan(500);
  });

  it("míchání zachová prvky", () => {
    const rng = createRng(1);
    const arr = shuffle(rng, [1, 2, 3, 4, 5, 6, 7, 8]);
    expect([...arr].sort()).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(next(rng)).toBeLessThan(1);
  });
});

describe("sláva", () => {
  it("součet zdrojů", () => {
    const fame = { ...emptyFame(), trophies: 3, queen: 5, spores: 1 };
    expect(totalFame({ fame })).toBe(9);
  });
});

describe("bezpečná náhoda (server)", () => {
  it("hody jsou 1–6, rovnoměrné a nedají se zopakovat seedem", () => {
    const counts = [0, 0, 0, 0, 0, 0];
    const r = createRng(42, true);
    const N = 60000;
    for (let i = 0; i < N; i++) counts[d6(r) - 1]++;
    for (const c of counts) expect(Math.abs(c - N / 6)).toBeLessThan(N / 6 * 0.05);
    const a = createRng(42, true);
    const b = createRng(42, true);
    const seqA = Array.from({ length: 20 }, () => d6(a)).join("");
    const seqB = Array.from({ length: 20 }, () => d6(b)).join("");
    expect(seqA).not.toBe(seqB);
    expect(a.seed).toBe(0); // ve stavu není nic, z čeho by šlo hody předpovědět
  });

  it("hra s bezpečnou náhodou: dvě hry se stejnými parametry mají jiný balíček", () => {
    const lobby = [{ id: "a", name: "A", hero: "borek" as const }, { id: "b", name: "B", hero: "mirra" as const }];
    const g1 = startGame(lobby, 1, { secure: true }).state;
    const g2 = startGame(lobby, 1, { secure: true }).state;
    expect(g1.rng.secure).toBe(true);
    expect(JSON.stringify(g1.piles)).not.toBe(JSON.stringify(g2.piles));
  });
});
