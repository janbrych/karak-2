import { describe, expect, it } from "vitest";
import { RESULT_DELAY, soundsFor } from "./cues.ts";

describe("zvuky k událostem", () => {
  it("souboj: kostky hned, výsledek a zranění až po dopadu kostek", () => {
    const s = new Map(soundsFor([
      { type: "combat", player: "p1", target: "0,-1", monster: "had", dice: [1, 2], attack: 3, strength: 7, result: "loss" },
      { type: "damage", player: "p1", amount: 1, reason: "had" },
    ], "p1"));
    expect(s.get("dice")).toBe(0);
    expect(s.get("loss")).toBe(RESULT_DELAY);
    expect(s.get("hit")!).toBeGreaterThan(RESULT_DELAY);
  });

  it("každý zvuk jen jednou za dávku, můj tah zazvoní jen mně", () => {
    const batch = [
      { type: "move", player: "p1", from: "0,0", to: "0,-1" },
      { type: "move", player: "p1", from: "0,-1", to: "0,-2" },
      { type: "turnStart", player: "p2", round: 3 },
    ] as const;
    expect(soundsFor(batch, "p1").map(([s]) => s)).toEqual(["step"]);
    expect(soundsFor(batch, "p2").map(([s]) => s)).toEqual(["step", "turn"]);
  });

  it("konec hry: fanfára při výhře, smutek při prohře", () => {
    expect(soundsFor([{ type: "gameOver", result: { kind: "loss" } }], "p1")[0][0]).toBe("defeat");
    expect(soundsFor([{ type: "gameOver", result: { kind: "win", winners: ["p2"], lastHit: "p2" } }], "p1")[0][0]).toBe("victory");
  });
});
