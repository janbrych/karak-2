import { describe, expect, it } from "vitest";
import { HERO_IDS, type HeroId } from "../content/heroes.ts";
import { createRng, next } from "../rng.ts";
import { applyAction } from "./actions.ts";
import { actorOf, botChoice } from "./bot.ts";
import { startGame } from "./turns.ts";

const seats = (heroes: HeroId[]) => heroes.map((hero, i) => ({ id: `p${i + 1}`, name: `Hráč ${i + 1}`, hero }));

function botGame(seed: number, n: number) {
  const { state } = startGame(seats(HERO_IDS.slice(0, n)), seed);
  const rng = createRng(seed * 13 + 5);
  let steps = 0;
  while (state.phase === "playing" && steps < 20000) {
    const id = actorOf(state)!;
    const a = botChoice(state, id, () => next(rng));
    expect(a).not.toBeNull();
    const r = applyAction(state, id, a!);
    if (!r.ok) throw new Error(`Bot zkusil nepovolenou akci ${JSON.stringify(a)}: ${r.error}`);
    steps++;
  }
  return { state, steps };
}

describe("počítačový hráč", () => {
  it("50 her 2–5 botů: každý tah je povolený a hry dojedou do konce", () => {
    let ended = 0, fame = 0;
    for (let seed = 1; seed <= 50; seed++) {
      const { state } = botGame(seed, 2 + (seed % 4));
      if (state.phase === "ended") ended++;
      fame += Math.max(...state.order.map((id) => Object.values(state.players[id].fame).reduce((a, b) => a + b, 0)));
    }
    expect(ended).toBe(50);
    expect(fame / 50).toBeGreaterThan(0); // boti opravdu něco získají, ne jen končí tahy
  }, 60_000);

  it("bez povolených akcí nevrací nic", () => {
    const { state } = startGame(seats(["mirra", "borek"]), 1);
    const other = state.order.find((id) => id !== state.turn!.player)!;
    expect(botChoice(state, other)).toBeNull();
  });
});
