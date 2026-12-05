import { describe, expect, it } from "vitest";
import {
  START_KEY, explore, chooseTile, rotateTile, legalExploreEdges, move, maskOf, canBreakWall,
  isConnected, type TileCard,
} from "../index.ts";
import { K, playing, put } from "../test/fixtures.ts";

const card = (def: TileCard["def"], edges: number[]): TileCard => ({ def, pattern: maskOf(edges as never) });

describe("průzkum", () => {
  it("dlaždice s jedním možným natočením se položí sama", () => {
    const s = playing(["borek", "mirra", "zar"]);
    s.deck = [card("pokladnice", [0])];
    const r = explore(s, "p1", 0);
    expect(r.ok).toBe(true);
    expect(s.board[K(0, -1)].def).toBe("pokladnice");
    expect(s.board[K(0, -1)].chest).toBe(true);
    expect(isConnected(s.board, START_KEY, 0)).toBe(true);
    expect(s.players.p1.pos).toBe(K(0, -1));
    expect(s.turn!.ab).toBe(2);
    expect(s.turn!.explored).toBe(true);
    expect(s.turn!.cameFrom).toBe(START_KEY);
    expect(s.players.p1.stats.explored).toBe(1);
  });

  it("víc natočení → hráč vybírá, špatné odmítne", () => {
    const s = playing(["borek", "mirra", "zar"]);
    s.deck = [card("chodba", [0, 3])];
    explore(s, "p1", 0);
    const pend = s.turn!.pending;
    expect(pend?.kind).toBe("rotateTile");
    if (pend?.kind !== "rotateTile") return;
    expect(pend.allowedRotations).toEqual([0, 3]);
    expect(rotateTile(s, "p1", 1).ok).toBe(false);
    expect(rotateTile(s, "p2", 0).ok).toBe(false);
    expect(rotateTile(s, "p1", 3).ok).toBe(true);
    expect(s.board[K(0, -1)]).toBeDefined();
    expect(s.turn!.pending).toBeNull();
  });

  it("během čekání na natočení nejde dělat nic jiného", () => {
    const s = playing(["borek", "mirra", "zar"]);
    s.deck = [card("chodba", [0, 3])];
    explore(s, "p1", 0);
    expect(move(s, "p1", K(0, 0)).ok).toBe(false);
    expect(explore(s, "p1", 1).ok).toBe(false);
  });

  it("po průzkumu se nedá hýbat ani znovu prozkoumávat", () => {
    const s = playing(["borek", "mirra", "zar"]);
    s.deck = [card("pokladnice", [0]), card("pokladnice", [0])];
    explore(s, "p1", 0);
    expect(move(s, "p1", START_KEY).ok).toBe(false);
    expect(explore(s, "p1", 0).ok).toBe(false);
  });

  it("doupě → příšera a čeká se na souboj", () => {
    const s = playing(["borek", "mirra", "zar"]);
    s.deck = [card("doupe", [0])];
    s.monsterBag = ["had"];
    explore(s, "p1", 2);
    expect(s.board[K(1, 0)].monster).toBe("had");
    expect(s.turn!.pending).toEqual({ kind: "combat", target: K(1, 0), ranged: false, stage: "before", dice: null, jiskra: false });
  });

  it("královna se objeví na Srdci chrámu", () => {
    const s = playing(["borek", "mirra", "zar"]);
    s.deck = [card("srdce", [0])];
    explore(s, "p1", 3);
    expect(s.queen.pos).toBe(K(0, 1));
    expect(s.turn!.pending?.kind).toBe("combat");
  });

  it("jen přes volný průchod vlastní dlaždice", () => {
    const s = playing(["borek", "mirra", "zar"]);
    put(s, K(0, -1), "chodba", [3]);
    s.deck = [card("chodba", [0, 3])];
    expect(legalExploreEdges(s, "p1").edges).toEqual([1, 2, 3, 4, 5]);
    expect(explore(s, "p1", 0).ok).toBe(false); // obsazeno
  });

  it("prázdný balíček, kletba Mlha, málo AB", () => {
    const s = playing(["borek", "mirra", "zar"]);
    s.deck = [];
    expect(explore(s, "p1", 0).ok).toBe(false);
    s.deck = [card("pokladnice", [0])];
    s.players.p1.curse = "mist";
    expect(explore(s, "p1", 0).ok).toBe(false);
    s.players.p1.curse = null;
    s.turn!.ab = 0;
    expect(explore(s, "p1", 0).ok).toBe(false);
  });

  it("Kořeny v nohou: průzkum stojí 2 AB", () => {
    const s = playing(["borek", "mirra", "zar"]);
    s.deck = [card("pokladnice", [0])];
    s.players.p1.curse = "roots";
    explore(s, "p1", 0);
    expect(s.turn!.ab).toBe(1);
  });

  it("Kamenec vybírá ze dvou, druhá jde pod balíček", () => {
    const s = playing(["kamenec", "mirra", "zar"]);
    const a = card("pokladnice", [0]);
    const b = card("svatyne", [0, 2, 4]);
    const c = card("chodba", [0, 3]);
    s.deck = [a, b, c];
    explore(s, "p1", 0);
    expect(s.turn!.pending?.kind).toBe("chooseTile");
    expect(chooseTile(s, "p1", 0).ok).toBe(true);
    expect(s.board[K(0, -1)].def).toBe("pokladnice");
    expect(s.deck).toEqual([c, b]);
  });

  it("Kamenec nesmí vrátit Srdce – vybere se samo", () => {
    const s = playing(["kamenec", "mirra", "zar"]);
    const other = card("chodba", [0, 3]);
    s.deck = [other, card("srdce", [0])];
    explore(s, "p1", 0);
    expect(s.queen.pos).toBe(K(0, -1));
    expect(s.deck).toEqual([other]);
  });

  it("prorazit zeď: jen bez volného průchodu, stojí 2 AB", () => {
    const s = playing(["borek", "mirra", "zar"]);
    // Brána uzavřená ze všech stran slepými uličkami
    for (const [q, r, e] of [[0, -1, 3], [1, -1, 4], [1, 0, 5], [0, 1, 0], [-1, 1, 1], [-1, 0, 2]] as const) {
      put(s, K(q, r), "chodba", [e]);
    }
    s.players.p1.pos = K(0, -1);
    s.deck = [card("pokladnice", [0])];
    expect(canBreakWall(s)).toBe(true);
    const legal = legalExploreEdges(s, "p1");
    expect(legal.breakWall).toBe(true);
    expect(explore(s, "p1", 0).ok).toBe(true);
    expect(s.turn!.ab).toBe(1);
    expect(isConnected(s.board, K(0, -1), 0)).toBe(true);
  });
});
