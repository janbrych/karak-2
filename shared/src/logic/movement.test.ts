import { describe, expect, it } from "vitest";
import { START_KEY, move, legalMoves, reachable, beginTurn } from "../index.ts";
import { K, playing, put } from "../test/fixtures.ts";

/*
 * Testovací mapa (q,r):
 *   Brána (0,0) — hrana 0 → (0,-1) chodba [3,0] → (0,-2) chodba [3,0] → (0,-3) chodba [3]
 *   Brána — hrana 2 → (1,0) doupě s obrem [5,2] → (2,0) chodba [5]
 */
function map(heroes: Parameters<typeof playing>[0]) {
  const s = playing(heroes);
  put(s, K(0, -1), "chodba", [3, 0]);
  put(s, K(0, -2), "chodba", [3, 0]);
  put(s, K(0, -3), "chodba", [3]);
  put(s, K(1, 0), "doupe", [5, 2], { monster: "obr" });
  put(s, K(2, 0), "chodba", [5]);
  return s;
}

describe("dosažitelná pole", () => {
  it("3 AB = 3 kroky po chodbě", () => {
    const s = playing(["borek", "mirra", "zar"]);
    put(s, K(0, -1), "chodba", [3, 0]);
    put(s, K(0, -2), "chodba", [3, 0]);
    put(s, K(0, -3), "chodba", [3, 0]);
    put(s, K(0, -4), "chodba", [3]);
    const r = reachable(s, "p1", 3);
    expect(r.get(K(0, -3))?.cost).toBe(3);
    expect(r.has(K(0, -4))).toBe(false);
  });

  it("2 hráči mají 4 AB", () => {
    const s = map(["borek", "mirra"]);
    expect(s.turn!.ab).toBe(4);
  });

  it("dlaždice s příšerou je cíl (souboj), ne průchod", () => {
    const s = map(["borek", "mirra", "zar"]);
    const r = legalMoves(s, "p1");
    expect(r.get(K(1, 0))?.combat).toBe(true);
    expect(r.has(K(2, 0))).toBe(false);
  });

  it("Šedka projde kolem příšery", () => {
    const s = map(["sedka", "mirra", "zar"]);
    const r = legalMoves(s, "p1");
    expect(r.get(K(2, 0))?.path).toEqual([START_KEY, K(1, 0), K(2, 0)]);
    expect(r.get(K(2, 0))?.combat).toBe(false);
  });

  it("zeď blokuje (nesedící průchody)", () => {
    const s = playing(["borek", "mirra", "zar"]);
    put(s, K(0, -1), "chodba", [0]); // nemá průchod dolů k Bráně
    expect(legalMoves(s, "p1").has(K(0, -1))).toBe(false);
  });

  it("kletba Kořeny v nohou zdvojí cenu kroku", () => {
    const s = map(["borek", "mirra", "zar"]);
    s.players.p1.curse = "roots";
    const r = legalMoves(s, "p1");
    expect(r.get(K(0, -1))?.cost).toBe(2);
    expect(r.has(K(0, -2))).toBe(false);
  });

  it("kořenový průchod jako portál za 1 AB", () => {
    const s = playing(["borek", "mirra", "zar"]);
    put(s, K(0, -1), "koren", [3, 0]);
    put(s, K(0, -2), "chodba", [3, 0]);
    put(s, K(0, -3), "chodba", [3, 0]);
    put(s, K(0, -4), "chodba", [3, 0]);
    put(s, K(0, -5), "koren", [3]);
    const r = legalMoves(s, "p1");
    // Brána → koren (1) → portál na koren (0,-5) (1) = 2 AB
    expect(r.get(K(0, -5))?.cost).toBe(2);
    expect(r.get(K(0, -5))?.steps).toEqual(["walk", "portal"]);
  });
});

describe("akce pohyb", () => {
  it("přesune hrdinu, odečte AB a zapíše cestu do logu", () => {
    const s = map(["borek", "mirra", "zar"]);
    const res = move(s, "p1", K(0, -2));
    expect(res.ok).toBe(true);
    expect(s.players.p1.pos).toBe(K(0, -2));
    expect(s.turn!.ab).toBe(1);
    expect(s.turn!.cameFrom).toBe(K(0, -1));
    expect(s.log.filter((e) => e.type === "move")).toHaveLength(2);
  });

  it("vstup na příšeru = čeká se na souboj, další pohyb nejde", () => {
    const s = map(["borek", "mirra", "zar"]);
    expect(move(s, "p1", K(1, 0)).ok).toBe(true);
    expect(s.turn!.pending).toEqual({ kind: "combat", target: K(1, 0), ranged: false, stage: "before", dice: null, jiskra: false });
    expect(s.turn!.cameFrom).toBe(START_KEY);
    const again = move(s, "p1", START_KEY);
    expect(again.ok).toBe(false);
  });

  it("odmítne: cizí tah, moc daleko, mimo desku; po průzkumu se hýbat smí", () => {
    const s = map(["borek", "mirra", "zar"]);
    expect(move(s, "p2", K(0, -1)).ok).toBe(false);
    expect(move(s, "p1", K(9, 9)).ok).toBe(false);
    s.turn!.ab = 1;
    expect(move(s, "p1", K(0, -2)).ok).toBe(false);
    s.turn!.ab = 3;
    s.turn!.explored = true;
    expect(move(s, "p1", K(0, -1)).ok).toBe(true); // pravidla v2: dlaždice se pokládá, hrdina dál chodí
  });

  it("ostatní hrdinové neblokují", () => {
    const s = map(["borek", "mirra", "zar"]);
    s.players.p2.pos = K(0, -1);
    expect(move(s, "p1", K(0, -2)).ok).toBe(true);
  });

  it("hráč může pohyb rozdělit na víc akcí", () => {
    const s = map(["borek", "mirra", "zar"]);
    expect(move(s, "p1", K(0, -1)).ok).toBe(true);
    expect(move(s, "p1", K(0, -3)).ok).toBe(true);
    expect(s.turn!.ab).toBe(0);
    beginTurn(s, "p2");
    expect(s.turn!.ab).toBe(3);
  });
});
