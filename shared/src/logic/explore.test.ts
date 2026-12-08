import { describe, expect, it } from "vitest";
import {
  START_KEY, drawPile, chooseTile, placeTile, legalPiles, legalActions, move, maskOf, cardOptions,
  isConnected, edgeBetween, parseKey, opposite, type HexKey, type TileCard, type GameState,
} from "../index.ts";
import { K, playing, put } from "../test/fixtures.ts";

const card = (def: TileCard["def"], edges: number[]): TileCard => ({ def, pattern: maskOf(edges as never) });
const edge = (a: HexKey, b: HexKey) => edgeBetween(parseKey(a), parseKey(b))!;
/** Natočení karty se vzorem [0], aby jediný průchod mířil z `at` na `to`. */
const facing = (at: HexKey, to: HexKey) => edge(at, to);
const empty = (s: GameState) => { s.piles = { chodby: [], saly: [], jeskyne: [] }; };

describe("průzkum z kupek", () => {
  it("táhne z vybrané kupky a položí dlaždici kamkoli k desce", () => {
    const s = playing(["borek", "mirra", "zar"]);
    empty(s);
    s.piles.saly = [card("pokladnice", [0])];
    expect(drawPile(s, "p1", "saly").ok).toBe(true);
    expect(s.turn!.ab).toBe(2);
    expect(s.turn!.pending?.kind).toBe("placeTile");
    const at = K(1, 0);
    expect(placeTile(s, "p1", at, facing(at, START_KEY)).ok).toBe(true);
    expect(s.board[at].chest).toBe(true);
    expect(isConnected(s.board, START_KEY, edge(START_KEY, at))).toBe(true);
    expect(s.players.p1.pos).toBe(START_KEY); // hrdina sám nevstupuje
    expect(s.turn!.explored).toBe(true);
    expect(s.players.p1.stats.explored).toBe(1);
    expect(s.piles.saly).toHaveLength(0);
  });

  it("natočení libovolné, jen aspoň jeden průchod musí navazovat; místo musí sousedit s deskou", () => {
    const s = playing(["borek", "mirra", "zar"]);
    empty(s);
    s.piles.chodby = [card("chodba", [0, 3])];
    drawPile(s, "p1", "chodby");
    const at = K(0, -1);
    expect(placeTile(s, "p1", K(5, 5), 0).ok).toBe(false); // daleko od desky
    expect(placeTile(s, "p1", at, 1).ok).toBe(false); // průchody míří do prázdna
    expect(placeTile(s, "p2", at, 0).ok).toBe(false); // není na tahu
    expect(placeTile(s, "p1", at, 3).ok).toBe(true); // 3 = stejný tvar jako 0
    expect(isConnected(s.board, at, edge(at, START_KEY))).toBe(true);
  });

  it("průchod, který narazí na zeď sousední dlaždice, zůstane zavřený", () => {
    const s = playing(["borek", "mirra", "zar"]);
    empty(s);
    const wall = K(1, -1);
    put(s, wall, "chodba", []); // bez průchodů
    const at = K(0, -1);
    s.piles.chodby = [card("sin", [0, 1, 2, 3, 4, 5])];
    drawPile(s, "p1", "chodby");
    expect(placeTile(s, "p1", at, 0).ok).toBe(true);
    expect(isConnected(s.board, at, edge(at, START_KEY))).toBe(true);
    expect(isConnected(s.board, at, edge(at, wall))).toBe(false);
  });

  it("po průzkumu se hrdina může dál hýbat, ale znovu prozkoumávat nesmí", () => {
    const s = playing(["borek", "mirra", "zar"]);
    empty(s);
    s.piles.chodby = [card("chodba", [0, 3]), card("chodba", [0, 3])];
    drawPile(s, "p1", "chodby");
    const at = K(0, -1);
    placeTile(s, "p1", at, 0);
    expect(drawPile(s, "p1", "chodby").ok).toBe(false);
    expect(move(s, "p1", at).ok).toBe(true);
    expect(s.players.p1.pos).toBe(at);
  });

  it("doupě → příšera čeká na dlaždici, souboj až když na ni hrdina vstoupí", () => {
    const s = playing(["borek", "mirra", "zar"]);
    empty(s);
    s.piles.saly = [card("doupe", [0])];
    s.monsterBag = ["had"];
    drawPile(s, "p1", "saly");
    const at = K(1, 0);
    placeTile(s, "p1", at, facing(at, START_KEY));
    expect(s.board[at].monster).toBe("had");
    expect(s.turn!.pending).toBeNull();
    move(s, "p1", at);
    expect(s.turn!.pending).toMatchObject({ kind: "combat", target: at });
  });

  it("královna se objeví na Srdci chrámu", () => {
    const s = playing(["borek", "mirra", "zar"]);
    empty(s);
    s.piles.saly = [card("srdce", [0])];
    drawPile(s, "p1", "saly");
    const at = K(0, 1);
    placeTile(s, "p1", at, facing(at, START_KEY));
    expect(s.queen.pos).toBe(at);
  });

  it("během čekání na položení nejde dělat nic jiného", () => {
    const s = playing(["borek", "mirra", "zar"]);
    empty(s);
    s.piles.chodby = [card("chodba", [0, 3])];
    s.piles.saly = [card("pokladnice", [0])];
    drawPile(s, "p1", "chodby");
    expect(move(s, "p1", K(0, 0)).ok).toBe(false);
    expect(drawPile(s, "p1", "saly").ok).toBe(false);
    expect(legalActions(s, "p1").every((a) => a.type === "placeTile")).toBe(true);
  });

  it("povolené akce: jen kupky, jejichž vrchní karta jde položit; všechna místa a natočení", () => {
    const s = playing(["borek", "mirra", "zar"]);
    empty(s);
    s.piles.chodby = [card("chodba", [0, 3])];
    s.piles.jeskyne = [card("haj", [0, 2, 4])];
    expect(legalPiles(s, "p1").piles).toEqual(["chodby", "jeskyne"]);
    drawPile(s, "p1", "jeskyne");
    const places = legalActions(s, "p1").filter((a) => a.type === "placeTile");
    expect(new Set(places.map((a) => a.type === "placeTile" && a.at)).size).toBe(6); // všech 6 míst kolem Brány
    expect(places.length).toBe(6); // trojcestí má 2 různá natočení, k Bráně míří vždy jen jedno
  });

  it("prázdná kupka, kletba Mlha, málo AB", () => {
    const s = playing(["borek", "mirra", "zar"]);
    empty(s);
    expect(drawPile(s, "p1", "chodby").ok).toBe(false);
    s.piles.chodby = [card("pokladnice", [0])];
    s.players.p1.curse = "mist";
    expect(drawPile(s, "p1", "chodby").ok).toBe(false);
    s.players.p1.curse = null;
    s.turn!.ab = 0;
    expect(drawPile(s, "p1", "chodby").ok).toBe(false);
  });

  it("Kořeny v nohou: průzkum stojí 2 AB", () => {
    const s = playing(["borek", "mirra", "zar"]);
    empty(s);
    s.piles.chodby = [card("chodba", [0, 3])];
    s.players.p1.curse = "roots";
    drawPile(s, "p1", "chodby");
    expect(s.turn!.ab).toBe(1);
  });

  it("Kamenec vybírá ze dvou vrchních karet kupky, druhá jde pod kupku", () => {
    const s = playing(["kamenec", "mirra", "zar"]);
    empty(s);
    const a = card("chodba", [0, 3]);
    const b = card("rozcesti", [0, 2, 4]);
    const c = card("sin", [0, 1, 3, 4]);
    s.piles.chodby = [a, b, c];
    drawPile(s, "p1", "chodby");
    expect(s.turn!.pending?.kind).toBe("chooseTile");
    expect(chooseTile(s, "p1", 0).ok).toBe(true);
    expect(s.turn!.pending).toMatchObject({ kind: "placeTile", card: a });
    expect(s.piles.chodby).toEqual([c, b]);
  });

  it("Kamenec nesmí vrátit Srdce – vybere se samo", () => {
    const s = playing(["kamenec", "mirra", "zar"]);
    empty(s);
    const other = card("doupe", [0, 3]);
    s.piles.saly = [other, card("srdce", [0])];
    drawPile(s, "p1", "saly");
    expect(s.turn!.pending).toMatchObject({ kind: "placeTile", card: { def: "srdce" } });
    expect(s.piles.saly).toEqual([other]);
  });

  it("prorazit zeď: když nejde položit nikam, stojí 2 AB a dlaždice jde jen vedle hrdiny", () => {
    const s = playing(["borek", "mirra", "zar"]);
    empty(s);
    // Brána uzavřená ze všech stran slepými uličkami
    const ring = [K(0, -1), K(1, -1), K(1, 0), K(0, 1), K(-1, 1), K(-1, 0)];
    for (const k of ring) put(s, k, "chodba", [edge(k, START_KEY)]);
    const hero = K(0, -1);
    s.players.p1.pos = hero;
    s.piles.chodby = [card("pokladnice", [0])];
    expect(legalPiles(s, "p1")).toEqual({ piles: ["chodby"], breakWall: true });
    expect(drawPile(s, "p1", "chodby").ok).toBe(true);
    expect(s.turn!.ab).toBe(1);
    const opts = cardOptions(s, card("pokladnice", [0]), { breakWall: true, from: hero });
    expect(opts.length).toBeGreaterThan(0);
    const at = opts[0].at;
    expect(placeTile(s, "p1", at, opts[0].rotations[0]).ok).toBe(true);
    expect(isConnected(s.board, hero, edge(hero, at))).toBe(true);
    expect(opposite(edge(hero, at))).toBe(edge(at, hero));
  });
});
