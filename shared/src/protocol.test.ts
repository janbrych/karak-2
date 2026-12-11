import { describe, expect, it } from "vitest";
import { applyAction, createRng, int, legalActions, parseAction, startGame, type HeroId } from "./index.ts";

describe("kontrola zpráv od klienta", () => {
  it("všechny akce, které hra nabízí, projdou beze změny", () => {
    const heroes: HeroId[] = ["mirra", "borek", "vesna", "kamenec", "zar"];
    const { state } = startGame(heroes.map((hero, i) => ({ id: `p${i}`, name: `H${i}`, hero })), 3);
    const rng = createRng(4);
    for (let i = 0; i < 3000 && state.phase === "playing"; i++) {
      const actor = state.turn!.player;
      const acts = legalActions(state, actor);
      for (const a of acts) expect(parseAction(JSON.parse(JSON.stringify(a)))).toEqual(a);
      const r = applyAction(state, actor, acts[int(rng, 0, acts.length - 1)]);
      expect(r.ok).toBe(true);
    }
  });

  it("nesmysly a podvrhy odmítne", () => {
    for (const bad of [
      null, 42, "endTurn", [], {}, { type: "hack" }, { type: "move" }, { type: "move", to: "0,0;drop table" },
      { type: "explore", edge: 6 }, { type: "rotateTile", rotation: 1.5 }, { type: "pickUp", item: "diamant" },
      { type: "pickUp", item: "mec", replace: 3 }, { type: "combatRoll" }, { type: "combatRoll", use: [-1] },
      { type: "combatRoll", use: "all" }, { type: "build", building: "hrad" }, { type: "train", unit: "drak" },
      { type: "steal", target: 5 }, { type: "pickUp", item: "__proto__" },
    ]) expect(parseAction(bad)).toBeNull();
  });

  it("nadbytečná pole zahodí", () => {
    expect(parseAction({ type: "endTurn", hp: 99 })).toEqual({ type: "endTurn" });
    expect(parseAction({ type: "move", to: "0,-1", ab: 99 })).toEqual({ type: "move", to: "0,-1" });
    // klient nemůže poslat vlastní hod kostkou – hází jen server
    expect(parseAction({ type: "combatRoll", use: [0], dice: [6, 6] })).toEqual({ type: "combatRoll", use: [0] });
    expect(parseAction({ type: "combatThrow", face: 5 })).toEqual({ type: "combatThrow" });
    expect(parseAction({ type: "combatThrow", all: "yes" })).toEqual({ type: "combatThrow" });
    expect(parseAction({ type: "combatThrow", all: true })).toEqual({ type: "combatThrow", all: true });
  });
});
