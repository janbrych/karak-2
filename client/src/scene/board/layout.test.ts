import { describe, expect, it } from "vitest";
import { legalActions, START_KEY, type PublicGame } from "@game/shared";
import { publicView } from "@game/shared";
import { playing, put, K } from "../../../../shared/src/test/fixtures.ts";
import { clickTargets, entryEdge, heroSlot, itemSlot, moveVia, playersByTile } from "./layout.ts";

describe("rozmístění na dlaždici", () => {
  it("hrdinové se nepřekrývají a nestojí na příšeře uprostřed", () => {
    for (const count of [1, 2, 3, 4, 5]) {
      const slots = Array.from({ length: count }, (_, i) => heroSlot(i, count, true));
      for (const s of slots) expect(Math.hypot(s.x, s.z)).toBeGreaterThan(0.9);
      for (let i = 0; i < count; i++)
        for (let j = i + 1; j < count; j++)
          expect(Math.hypot(slots[i].x - slots[j].x, slots[i].z - slots[j].z)).toBeGreaterThan(0.6);
    }
    expect(heroSlot(0, 1, false)).toEqual({ x: 0, z: 0 });
  });
  it("předměty leží dál od středu než hrdinové", () => {
    for (let i = 0; i < 6; i++) expect(Math.hypot(itemSlot(i).x, itemSlot(i).z)).toBeGreaterThan(1.5);
  });
  it("nová dlaždice se odkrývá od pole, odkud hrdina přišel", () => {
    expect(entryEdge(K(0, -1), START_KEY)).toBe(3); // přišel z jihu
    expect(entryEdge(K(0, -1), null)).toBeNull();
  });
});

describe("cíle kliknutí z povolených akcí", () => {
  it("pohyb míří na sousední pole; průzkum už se na desce neklikám (kupky)", () => {
    const s = playing(["borek", "mirra"]);
    put(s, K(0, -1), "chodba", [0, 3]);
    const g = publicView(s) as PublicGame;
    const t = clickTargets(legalActions(s, "p1"), g, "p1");
    expect(t.get(K(0, -1))?.[0].kind).toBe("move");
    expect([...t.values()].flat().some((x) => x.kind === "explore")).toBe(false);
    expect(playersByTile(g).get(START_KEY)).toEqual(["p1", "p2"]);
  });
  it("hráč, který není na tahu, nemá kam kliknout", () => {
    const s = playing(["borek", "mirra"]);
    expect(clickTargets(legalActions(s, "p2"), publicView(s) as PublicGame, "p2").size).toBe(0);
  });
});

describe("moveVia – cesta po dlaždicích", () => {
  it("pohyb o 3 pole = 2 mezizastávky, pohyb o 1 pole žádné", () => {
    const via = moveVia([
      { type: "move", player: "p1", from: "0,0", to: "0,-1" },
      { type: "move", player: "p1", from: "0,-1", to: "1,-2" },
      { type: "move", player: "p1", from: "1,-2", to: "2,-2" },
      { type: "move", player: "p2", from: "0,0", to: "1,0" },
    ]);
    expect(via.get("p1")).toEqual(["0,-1", "1,-2"]);
    expect(via.has("p2")).toBe(false);
  });
});
