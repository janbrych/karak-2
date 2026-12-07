import { describe, expect, it } from "vitest";
import {
  startGame, applyAction, legalActions, offerTrade, respondTrade, exploreTarget, attackEdge, edgeBetween,
  hexToWorld, treasureDef, createRng, int, START_KEY, type Action, type HeroId, type LobbyPlayer,
} from "../index.ts";
import { K, playing, put } from "../test/fixtures.ts";

const lobby = (heroes: HeroId[]): LobbyPlayer[] => heroes.map((hero, i) => ({ id: `p${i + 1}`, name: `Hráč ${i + 1}`, hero }));

describe("applyAction – jednotný vstup pro server", () => {
  it("předměty přes akce: sebrat, zahodit, otevřít truhlu, seslat kouzlo", () => {
    const s = playing(["borek", "mirra"]);
    const tile = s.board[START_KEY];
    tile.items = ["palcat"];
    expect(applyAction(s, "p1", { type: "pickUp", item: "palcat" }).ok).toBe(true);
    expect(s.players.p1.weapons).toEqual(["palcat"]);
    expect(applyAction(s, "p1", { type: "drop", item: "palcat" }).ok).toBe(true);
    expect(tile.items).toContain("palcat");

    put(s, K(0, -1), "pokladnice", [3], { chest: true });
    s.players.p1.pos = K(0, -1);
    s.players.p1.hasKey = true;
    expect(applyAction(s, "p1", { type: "openChest" }).ok).toBe(true);
    expect(s.board[K(0, -1)].chest).toBe(false);

    const t2 = playing(["mirra", "borek"]);
    t2.players.p1.hp = 2;
    expect(applyAction(t2, "p1", { type: "castSpell", spell: "pyl" }).ok).toBe(true);
    expect(t2.players.p1.hp).toBe(5);
  });

  it("cizí hráč nesmí hrát za aktivního", () => {
    const s = playing(["borek", "mirra"]);
    expect(applyAction(s, "p2", { type: "endTurn" }).ok).toBe(false);
    expect(applyAction(s, "p2", { type: "rest" }).ok).toBe(false);
    expect(legalActions(s, "p2")).toEqual([]);
  });

  it("neznámá akce od klienta je odmítnuta", () => {
    const s = playing(["borek", "mirra"]);
    const r = applyAction(s, "p1", { type: "hack" } as unknown as Action);
    expect(r.ok).toBe(false);
  });

  it("po skončené hře nejde hrát nic", () => {
    const s = playing(["borek", "mirra"]);
    s.phase = "ended";
    expect(legalActions(s, "p1")).toEqual([]);
    expect(applyAction(s, "p1", { type: "endTurn" }).ok).toBe(false);
  });
});

describe("výměna – druhá kontrola při přijetí", () => {
  it("když se mezitím změní inventář, výměna neproběhne a nic nestojí", () => {
    const s = playing(["borek", "mirra"]);
    s.players.p1.weapons = ["palcat"];
    expect(offerTrade(s, "p1", "p2", ["palcat"], []).ok).toBe(true);
    expect(legalActions(s, "p2")).toContainEqual({ type: "respondTrade", accept: true });
    s.players.p1.weapons = []; // předmět mezitím zmizel
    expect(respondTrade(s, "p2", true).ok).toBe(false);
    expect(s.players.p2.weapons).toEqual([]);
    expect(s.turn!.ab).toBe(4);
  });
});

describe("start hry – kontrola vstupu z lobby", () => {
  it("odmítne neznámého hrdinu a dva hráče se stejným id", () => {
    expect(() => startGame(lobby(["borek", "nikdo" as HeroId]), 1)).toThrow();
    const dup = lobby(["borek", "mirra"]);
    dup[1].id = "p1";
    expect(() => startGame(dup, 1)).toThrow();
  });
});

describe("determinismus – stejný seed = stejná hra", () => {
  function play(seed: number) {
    const { state } = startGame(lobby(["borek", "mirra", "vesna"]), seed);
    const rng = createRng(seed + 99);
    for (let i = 0; i < 400 && state.phase === "playing"; i++) {
      const actor = state.turn?.player ?? state.order.find((id) => state.turn?.trade?.to === id)!;
      const acts = legalActions(state, actor);
      applyAction(state, actor, acts[int(rng, 0, acts.length - 1)]);
    }
    return state;
  }

  it("dvě hry se stejným seedem a stejnými tahy skončí ve stejném stavu", () => {
    expect(JSON.stringify(play(7))).toBe(JSON.stringify(play(7)));
    expect(JSON.stringify(play(7))).not.toBe(JSON.stringify(play(8)));
  });
});

describe("pomocné funkce pro UI", () => {
  it("exploreTarget a attackEdge počítají sousedy", () => {
    expect(exploreTarget(START_KEY, 0)).toBe(K(0, -1));
    expect(exploreTarget(START_KEY, 2)).toBe(K(1, 0));
    expect(attackEdge(START_KEY, K(0, 1))).toBe(3);
    expect(edgeBetween({ q: 0, r: 0 }, { q: 2, r: 0 })).toBeNull();
  });

  it("hexToWorld: sousední dlaždice jsou stejně daleko", () => {
    const o = hexToWorld({ q: 0, r: 0 }, 1);
    expect(o).toEqual({ x: 0, z: 0 });
    for (const h of [{ q: 1, r: 0 }, { q: 0, r: 1 }, { q: -1, r: 1 }]) {
      const p = hexToWorld(h, 1);
      expect(Math.hypot(p.x, p.z)).toBeCloseTo(Math.sqrt(3));
    }
  });

  it("treasureDef vrátí definici předmětu", () => {
    expect(treasureDef("kopi").kind).toBe("weapon");
    expect(treasureDef("koruna").kind).toBe("relic");
  });
});
