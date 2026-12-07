import { describe, expect, it } from "vitest";
import { applyAction, createRng, int, legalActions, parseAction, startGame, type HeroId } from "./index.ts";

describe("kontrola zpráv od klienta", () => {
  it("všechny akce, které hra nabízí, projdou beze změny", () => {
    const heroes: HeroId[] = ["mirra", "borek", "vesna", "kamenec", "zar"];
    const { state } = startGame(heroes.map((hero, i) => ({ id: `p${i}`, name: `H${i}`, hero })), 3);
    const rng = createRng(4);
    for (let i = 0; i < 2000 && state.phase === "playing"; i++) {
      const actor = state.turn?.player ?? state.order.find((id) => state.turn?.trade?.to === id)!;
      const acts = legalActions(state, actor);
      for (const a of acts) expect(parseAction(JSON.parse(JSON.stringify(a)))).toEqual(a);
      applyAction(state, actor, acts[int(rng, 0, acts.length - 1)]);
    }
  });

  it("výměna a další akce s parametry", () => {
    expect(parseAction({ type: "offerTrade", to: "p2", give: ["palcat"], take: [] }))
      .toEqual({ type: "offerTrade", to: "p2", give: ["palcat"], take: [] });
    expect(parseAction({ type: "castSpell", spell: "skok", target: "1,-1" })).toEqual({ type: "castSpell", spell: "skok", target: "1,-1" });
    expect(parseAction({ type: "burn" })).toEqual({ type: "burn" });
  });

  it("nesmysly a podvrhy odmítne", () => {
    for (const bad of [
      null, 42, "endTurn", [], {}, { type: "hack" }, { type: "move" }, { type: "move", to: "0,0;drop table" },
      { type: "explore", edge: 6 }, { type: "explore", edge: "1" }, { type: "rotateTile", rotation: 1.5 },
      { type: "chooseTile", index: 2 }, { type: "pickUp", item: "diamant" }, { type: "pickUp", item: "srp", replace: 3 },
      { type: "castSpell", spell: "palcat" }, { type: "combatRoll", jiskra: "ano" }, { type: "combatReroll" },
      { type: "offerTrade", to: "p2", give: "palcat", take: [] }, { type: "offerTrade", to: "", give: [], take: [] },
      { type: "respondTrade", accept: 1 }, { type: "mirraHeal", target: 5 }, { type: "pickUp", item: "__proto__" },
    ]) expect(parseAction(bad)).toBeNull();
  });

  it("nadbytečná pole zahodí", () => {
    expect(parseAction({ type: "endTurn", hp: 99 })).toEqual({ type: "endTurn" });
    expect(parseAction({ type: "move", to: "0,-1", ab: 99 })).toEqual({ type: "move", to: "0,-1" });
    // klient nemůže poslat vlastní hod kostkou – hází jen server
    expect(parseAction({ type: "combatRoll", dice: [6, 6] })).toEqual({ type: "combatRoll" });
    expect(parseAction({ type: "openChest", lockpick: true, roll: 6 })).toEqual({ type: "openChest", lockpick: true });
  });
});
