import { describe, expect, it } from "vitest";
import { applyAction, botChoice, createRng, next, startGame, type HeroId } from "../index.ts";

describe("bot", () => {
  it("odehraje celou hru bez chyb a hra skončí", () => {
    const heroes: HeroId[] = ["mirra", "borek", "vesna", "kamenec"];
    for (const seed of [1, 2, 3]) {
      const { state } = startGame(heroes.map((hero, i) => ({ id: `p${i}`, name: `B${i}`, hero })), seed);
      const rng = createRng(seed);
      for (let i = 0; i < 20000 && state.phase === "playing"; i++) {
        const id = state.turn!.player;
        const a = botChoice(state, id, () => next(rng))!;
        const r = applyAction(state, id, a);
        if (!r.ok) throw new Error(`${JSON.stringify(a)}: ${r.error}`);
      }
      expect(state.phase).toBe("ended");
    }
  }, 30_000); // 3 celé hry – při souběhu testů trvá déle než výchozích 5 s
});
