import { describe, expect, it } from "vitest";
import {
  START_KEY, explore, chooseTile, rotateTile, legalExploreEdges, legalActions, move, maskOf, canBreakWall, combatRoll,
  isConnected, type TileCard,
} from "../index.ts";
import { K, forceRolls, playing, put } from "../test/fixtures.ts";

const card = (def: TileCard["def"], edges: number[]): TileCard => ({ def, pattern: maskOf(edges as never) });

describe("průzkum z balíčku (pravidla 3.0)", () => {
  it("hrdina vyrazí průchodem, táhne vrchní kartu, vstoupí a hned se objeví příšera → souboj", () => {
    const s = playing(["borek", "mirra", "zar"]);
    s.deck = [card("pokladnice", [0])];
    s.monsterBag = ["bedla"];
    const r = explore(s, "p1", 0);
    expect(r.ok).toBe(true);
    const t = s.board[K(0, -1)];
    expect(t.def).toBe("pokladnice");
    expect(t.chest).toBe(true);
    expect(t.monster).toBe("bedla");
    expect(isConnected(s.board, START_KEY, 0)).toBe(true);
    expect(s.players.p1.pos).toBe(K(0, -1)); // hrdina vstoupil
    expect(s.turn!.ab).toBe(2);
    expect(s.turn!.cameFrom).toBe(START_KEY);
    expect(s.turn!.pending).toMatchObject({ kind: "combat", target: K(0, -1) });
    expect(s.players.p1.stats.explored).toBe(1);
    expect(s.deck).toHaveLength(0);
  });

  it("výhra: příšera zmizí a hrdina zůstává; prohra: ústup a příšera čeká", () => {
    const s = playing(["borek", "mirra", "zar"]);
    s.deck = [card("chodba", [0]), card("chodba", [0])];
    s.monsterBag = ["bedla", "bedla"];
    explore(s, "p1", 0);
    forceRolls(s, [6, 6]);
    combatRoll(s, "p1");
    expect(s.board[K(0, -1)].monster).toBeNull();
    expect(s.players.p1.pos).toBe(K(0, -1));
    expect(s.turn!.over).toBe(true); // souboj končí tah

    const t = playing(["borek", "mirra", "zar"]);
    t.deck = [card("chodba", [0])];
    t.monsterBag = ["bedla"];
    explore(t, "p1", 0);
    forceRolls(t, [1, 1]);
    combatRoll(t, "p1");
    expect(t.board[K(0, -1)].monster).toBe("bedla");
    expect(t.players.p1.pos).toBe(START_KEY);
  });

  it("rovná chodba jde natočit jen jedním způsobem → položí se sama", () => {
    const s = playing(["borek", "mirra", "zar"]);
    s.deck = [card("chodba", [0, 3])];
    explore(s, "p1", 0);
    expect(s.turn!.pending?.kind).toBe("combat");
  });

  it("víc natočení → hráč vybírá, špatné odmítne", () => {
    const s = playing(["borek", "mirra", "zar"]);
    s.deck = [card("chodba", [0, 2])];
    explore(s, "p1", 0);
    const pend = s.turn!.pending;
    expect(pend?.kind).toBe("rotateTile");
    if (pend?.kind !== "rotateTile") return;
    expect(pend.allowedRotations).toEqual([1, 3]);
    expect(legalActions(s, "p1")).toEqual([{ type: "rotateTile", rotation: 1 }, { type: "rotateTile", rotation: 3 }]);
    expect(rotateTile(s, "p1", 0).ok).toBe(false);
    expect(rotateTile(s, "p2", 1).ok).toBe(false);
    expect(rotateTile(s, "p1", 3).ok).toBe(true);
    expect(s.board[K(0, -1)]).toBeDefined();
    expect(s.turn!.pending?.kind).toBe("combat");
  });

  it("rozcestí má dvě různá natočení", () => {
    const s = playing(["borek", "mirra", "zar"]);
    s.deck = [card("rozcesti", [0, 1, 3])];
    explore(s, "p1", 0);
    const pend = s.turn!.pending;
    expect(pend?.kind === "rotateTile" && pend.allowedRotations.length).toBeGreaterThan(1);
  });

  it("během čekání na natočení nejde dělat nic jiného", () => {
    const s = playing(["borek", "mirra", "zar"]);
    s.deck = [card("chodba", [0, 3])];
    explore(s, "p1", 0);
    expect(move(s, "p1", K(0, 0)).ok).toBe(false);
    expect(explore(s, "p1", 1).ok).toBe(false);
  });

  it("Svatyně je bez příšery – hrdina může jít dál a prozkoumávat znovu", () => {
    const s = playing(["borek", "mirra", "zar"]);
    s.deck = [card("svatyne", [0, 3]), card("chodba", [0])];
    explore(s, "p1", 0);
    expect(s.turn!.pending).toBeNull();
    expect(s.players.p1.pos).toBe(K(0, -1));
    expect(explore(s, "p1", 0).ok).toBe(true);
  });

  it("královna se objeví na Srdci chrámu a hned se s ní bojuje", () => {
    const s = playing(["borek", "mirra", "zar"]);
    s.deck = [card("srdce", [0])];
    explore(s, "p1", 0);
    expect(s.queen.pos).toBe(K(0, -1));
    expect(s.turn!.pending?.kind).toBe("combat");
  });

  it("nejde přes zeď, z dlaždice s příšerou, s Mlhou v hlavě, bez AB ani s prázdným balíčkem", () => {
    const s = playing(["borek", "mirra", "zar"]);
    put(s, K(0, -1), "chodba", [3]);
    s.players.p1.pos = K(0, -1);
    s.deck = [card("chodba", [0, 3])];
    expect(legalExploreEdges(s, "p1").edges).toEqual([]);
    expect(explore(s, "p1", 0).ok).toBe(false);
    s.players.p1.pos = START_KEY;
    s.board[START_KEY].monster = "had";
    expect(legalExploreEdges(s, "p1").edges).toEqual([]);
    s.board[START_KEY].monster = null;
    s.players.p1.curse = "mist";
    expect(explore(s, "p1", 1).ok).toBe(false);
    s.players.p1.curse = null;
    s.turn!.ab = 0;
    expect(explore(s, "p1", 1).ok).toBe(false);
    s.turn!.ab = 3;
    s.deck = [];
    expect(explore(s, "p1", 1).ok).toBe(false);
  });

  it("Kořeny v nohou: průzkum stojí 2 AB", () => {
    const s = playing(["borek", "mirra", "zar"]);
    s.deck = [card("svatyne", [0, 2, 4])];
    s.players.p1.curse = "roots";
    explore(s, "p1", 1);
    expect(s.turn!.ab).toBe(1);
  });

  it("Kamenec táhne 2 a vybírá, druhá jde pod balíček", () => {
    const s = playing(["kamenec", "mirra", "zar"]);
    const a = card("chodba", [0, 3]);
    const b = card("svatyne", [0, 2, 4]);
    const c = card("sin", [0, 1, 3, 4]);
    s.deck = [a, b, c];
    explore(s, "p1", 0);
    expect(s.turn!.pending?.kind).toBe("chooseTile");
    expect(chooseTile(s, "p1", 1).ok).toBe(true);
    expect(s.board[K(0, -1)].def).toBe("svatyne");
    expect(s.deck).toEqual([c, a]);
  });

  it("Kamenec nesmí vrátit Srdce – vybere se samo", () => {
    const s = playing(["kamenec", "mirra", "zar"]);
    const other = card("doupe", [0, 3]);
    s.deck = [other, card("srdce", [0])];
    explore(s, "p1", 0);
    expect(s.board[K(0, -1)].def).toBe("srdce");
    expect(s.deck).toEqual([other]);
  });

  it("prorazit zeď: jen když nikde není volný průchod, stojí 2 AB", () => {
    const s = playing(["borek", "mirra", "zar"]);
    for (const [q, r, e] of [[0, -1, 3], [1, -1, 4], [1, 0, 5], [0, 1, 0], [-1, 1, 1], [-1, 0, 2]] as const) {
      put(s, K(q, r), "chodba", [e]);
    }
    s.players.p1.pos = K(0, -1);
    s.deck = [card("svatyne", [0, 2, 4])];
    expect(canBreakWall(s)).toBe(true);
    const legal = legalExploreEdges(s, "p1");
    expect(legal.breakWall).toBe(true);
    expect(explore(s, "p1", legal.edges[0]).ok).toBe(true);
    expect(s.turn!.ab).toBe(1);
  });
});
