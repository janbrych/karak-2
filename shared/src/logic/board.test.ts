import { describe, expect, it } from "vitest";
import {
  RULES, TILES, createRng, createGameState, buildDeck, buildMonsterBag, buildTreasureBag,
  START_KEY, isConnected, adjacentConnected, frontierEdges, anyFrontier, wallEdges, portalTargets,
  allowedRotations, bestRotations, placeTileFrom, drawTile, monsterCap, drawMonster, returnTileToBottom, infectedCount,
  maskOf, hexKey, neighbor, ORIGIN, type Edge, type TileCard,
} from "../index.ts";

const card = (def: TileCard["def"], edges: Edge[]): TileCard => ({ def, pattern: maskOf(edges) });
const keyAt = (e: Edge) => hexKey(neighbor(ORIGIN, e));

describe("balíček", () => {
  it("má správnou velikost pro 2–5 hráčů (+ Srdce)", () => {
    for (const n of [2, 3, 4, 5]) {
      const deck = buildDeck(createRng(n), n);
      expect(deck).toHaveLength(RULES.deckByPlayers[n] + 1);
      expect(deck.filter((c) => c.def === "srdce")).toHaveLength(1);
    }
  });

  it("Srdce je vždy ve spodní třetině", () => {
    for (let seed = 0; seed < 300; seed++) {
      const deck = buildDeck(createRng(seed), 2 + (seed % 4));
      const i = deck.findIndex((c) => c.def === "srdce");
      const len = deck.length - 1;
      expect(i).toBeGreaterThanOrEqual(len - Math.floor(len / 3));
    }
  });

  it("nikdy neodebere Svatyně ani Kořenové průchody", () => {
    for (let seed = 0; seed < 50; seed++) {
      const deck = buildDeck(createRng(seed), 2);
      expect(deck.filter((c) => c.def === "svatyne")).toHaveLength(TILES.svatyne.count);
      expect(deck.filter((c) => c.def === "koren")).toHaveLength(TILES.koren.count);
    }
  });

  it("sáčky mají 30 příšer a 31 pokladů", () => {
    expect(buildMonsterBag(createRng(1))).toHaveLength(30);
    expect(buildTreasureBag(createRng(1))).toHaveLength(31);
  });

  it("stejný seed = stejný balíček", () => {
    expect(buildDeck(createRng(9), 4)).toEqual(buildDeck(createRng(9), 4));
  });
});

describe("startovní deska", () => {
  it("Brána uprostřed se 6 volnými průchody", () => {
    const s = createGameState(1, 3);
    expect(s.board[START_KEY].def).toBe("brana");
    expect(frontierEdges(s.board, START_KEY)).toHaveLength(6);
    expect(anyFrontier(s.board)).toBe(true);
  });

  it("odmítne nepodporovaný počet hráčů", () => {
    expect(() => createGameState(1, 1)).toThrow();
    expect(() => createGameState(1, 6)).toThrow();
  });
});

describe("pokládání dlaždic", () => {
  it("natočení musí navazovat na průchod", () => {
    // jdu z Brány hranou 1 (SV) → nová dlaždice musí mít průchod na hraně 4 (JZ)
    expect(allowedRotations(card("chodba", [0, 3]), 1)).toEqual([1, 4]);
    expect(allowedRotations(card("pokladnice", [0]), 1)).toEqual([4]);
  });

  it("položená dlaždice je napojená na Bránu", () => {
    const s = createGameState(1, 2);
    s.monsterBag = [];
    placeTileFrom(s, START_KEY, 2, card("chodba", [0, 3]), 2);
    const pos = keyAt(2);
    expect(isConnected(s.board, START_KEY, 2)).toBe(true);
    expect(isConnected(s.board, pos, 5)).toBe(true);
    expect(adjacentConnected(s.board, pos)).toEqual([START_KEY]);
    expect(frontierEdges(s.board, pos)).toEqual([2]);
  });

  it("nesedící hrany jsou zeď", () => {
    const s = createGameState(1, 2);
    // dlaždice na hraně 0 s průchody 3 (dolů) a 1 → hrana 2 sousedí s místem keyAt(1)
    placeTileFrom(s, START_KEY, 0, card("chodba", [0, 3]), 0); // průchody 0 a 3
    placeTileFrom(s, START_KEY, 1, card("pokladnice", [0]), 4); // jen průchod 4 (zpět k Bráně)
    // keyAt(0) a keyAt(1) sousedí, ale nemají průchod → nespojené
    expect(adjacentConnected(s.board, keyAt(0))).toEqual([START_KEY]);
    expect(adjacentConnected(s.board, keyAt(1))).toEqual([START_KEY]);
  });

  it("odmítne špatné natočení, obsazené místo i chybějící průchod", () => {
    const s = createGameState(1, 2);
    expect(() => placeTileFrom(s, START_KEY, 0, card("chodba", [0, 3]), 1)).toThrow();
    placeTileFrom(s, START_KEY, 0, card("chodba", [0, 3]), 0);
    expect(() => placeTileFrom(s, START_KEY, 0, card("chodba", [0, 3]), 0)).toThrow();
    expect(() => placeTileFrom(s, keyAt(0), 1, card("chodba", [0, 3]), 1)).toThrow();
  });

  it("prorazit zeď otevře i původní dlaždici", () => {
    const s = createGameState(1, 2);
    placeTileFrom(s, START_KEY, 0, card("chodba", [0, 3]), 0);
    const from = keyAt(0);
    expect(wallEdges(s.board, from)).toContain(1);
    placeTileFrom(s, from, 1, card("chodba", [0, 3]), 1, { breakWall: true });
    expect(isConnected(s.board, from, 1)).toBe(true);
  });

  it("symboly: příšera, truhla, klíč, zamoření, královna", () => {
    const s = createGameState(1, 2);
    s.monsterBag = ["obr"];
    const r1 = placeTileFrom(s, START_KEY, 0, card("doupe", [0, 3]), 0, { player: "p1" });
    expect(r1.tile.monster).toBe("obr");
    expect(r1.events.map((e) => e.type)).toEqual(["explore", "monsterAppears"]);
    expect(placeTileFrom(s, START_KEY, 1, card("pokladnice", [0]), 4).tile.chest).toBe(true);
    expect(placeTileFrom(s, START_KEY, 2, card("straznice", [0, 3]), 2).tile.items).toEqual(["key"]);
    expect(placeTileFrom(s, START_KEY, 3, card("zamoreny", [0, 2, 4]), 0).tile.infected).toBe(true);
    expect(infectedCount(s.board)).toBe(1);
    const q = placeTileFrom(s, START_KEY, 4, card("srdce", [0]), 1);
    expect(q.tile.monster).toBe("queen");
    expect(s.queen.pos).toBe(keyAt(4));
  });

  it("příšera se objeví na každé nové dlaždici kromě Svatyně; prázdný sáček se doplní", () => {
    const s = createGameState(1, 2);
    s.monsterBag = [];
    expect(placeTileFrom(s, START_KEY, 0, card("chodba", [0, 3]), 0).tile.monster).not.toBeNull();
    expect(s.monsterBag.length).toBeGreaterThan(0);
    expect(s.monsterBag).not.toContain("matka");
    expect(placeTileFrom(s, START_KEY, 1, card("svatyne", [0, 2, 4]), 4).tile.monster).toBeNull();
  });

  it("u Brány slabé příšery, dál od ní silnější, v Doupěti o 2 silnější", () => {
    expect(monsterCap(keyAt(0), "chodba")).toBe(5);
    expect(monsterCap(keyAt(0), "doupe")).toBe(7);
    expect(monsterCap("0,-3" as never, "chodba")).toBe(7);
    expect(monsterCap("0,-5" as never, "chodba")).toBe(8);
    expect(monsterCap("0,-6" as never, "chodba")).toBe(99);
    const s = createGameState(1, 2);
    s.monsterBag = ["obr", "bedla", "mimik"];
    expect(drawMonster(s, 6)).toBe("bedla");
    expect(drawMonster(s, 6)).toBe("mimik"); // nic do 6 → nejslabší ze zbytku
  });

  it("odebírání pro méně hráčů nechá aspoň 2 háje a 2 potoky", () => {
    for (let seed = 0; seed < 30; seed++) {
      const deck = createGameState(seed, 2).deck;
      expect(deck.filter((c) => c.def === "haj").length).toBeGreaterThanOrEqual(2);
      expect(deck.filter((c) => c.def === "potok").length).toBeGreaterThanOrEqual(2);
    }
  });

  it("kořenové průchody se propojí jako portál", () => {
    const s = createGameState(1, 2);
    placeTileFrom(s, START_KEY, 0, card("koren", [0, 3]), 0);
    placeTileFrom(s, START_KEY, 3, card("koren", [0, 3]), 0);
    expect(portalTargets(s.board, keyAt(0))).toEqual([keyAt(3)]);
    expect(portalTargets(s.board, START_KEY)).toEqual([]);
  });

  it("nejlepší natočení otevírá nejvíc nových průchodů", () => {
    const s = createGameState(1, 2);
    const c = card("rozcesti", [0, 1, 3]);
    const best = bestRotations(s.board, keyAt(0), c, 0);
    expect(best.length).toBeGreaterThan(0);
    for (const rot of best) expect(allowedRotations(c, 0)).toContain(rot);
  });

  it("tahání a vrácení karty (Kamenec)", () => {
    const s = createGameState(3, 2);
    const len = s.deck.length;
    const first = drawTile(s)!;
    expect(s.deck).toHaveLength(len - 1);
    if (first.def !== "srdce") {
      returnTileToBottom(s, first);
      expect(s.deck[s.deck.length - 1]).toBe(first);
    }
    expect(() => returnTileToBottom(s, { def: "srdce", pattern: 1 })).toThrow();
  });

  it("celý balíček se dá vyložit bez zaseknutí (100 náhodných map)", () => {
    for (let seed = 0; seed < 100; seed++) {
      const s = createGameState(seed, 2 + (seed % 4));
      const rng = createRng(seed + 1000);
      while (s.deck.length) {
        const fronts = (Object.keys(s.board) as (keyof typeof s.board)[])
          .flatMap((k) => frontierEdges(s.board, k).map((e: number) => [k, e as 0] as const));
        if (!fronts.length) break;
        const [from, e] = fronts[Math.floor((rng.seed >>> 0) % fronts.length)];
        rng.seed = (rng.seed * 1103515245 + 12345) | 0;
        const c = drawTile(s)!;
        const rot = bestRotations(s.board, hexKey(neighbor({ q: +from.split(",")[0], r: +from.split(",")[1] }, e)), c, e)[0];
        placeTileFrom(s, from, e, c, rot);
      }
      expect(s.queen.pos).not.toBeNull();
    }
  });
});
