import { describe, expect, it } from "vitest";
import { COUNTER_AFTER, IMPACT_AT, STRIKE_TIME, heroPose, monsterPose, shakeAmount } from "./choreo.ts";

describe("choreografie souboje", () => {
  it("hrdina se napřáhne dozadu a v okamžiku zásahu je u příšery", () => {
    expect(heroPose(0.1, "win", 1).z).toBeLessThan(0);
    expect(heroPose(IMPACT_AT, "win", 1).z).toBeCloseTo(1);
  });

  it("před výpadem i po něm stojí hrdina i příšera na svém místě", () => {
    for (const r of ["win", "draw", "loss"] as const) {
      expect(heroPose(0, r, 1)).toEqual({ z: 0, y: 0, tilt: 0 });
      expect(heroPose(STRIKE_TIME, r, 1)).toEqual({ z: 0, y: 0, tilt: 0 });
      expect(Math.abs(heroPose(STRIKE_TIME - 0.01, r, 1).z)).toBeLessThan(0.05);
      expect(Math.abs(monsterPose(STRIKE_TIME - 0.01, r).z)).toBeLessThan(0.6); // při výhře příšera už mizí
    }
  });

  it("prohra: příšera vrátí úder a hrdina odletí dozadu", () => {
    const counter = IMPACT_AT + COUNTER_AFTER;
    expect(monsterPose(counter, "loss").z).toBeGreaterThan(0.4);
    expect(heroPose(counter + 0.3, "loss", 1).z).toBeLessThan(0);
  });

  it("výhra: příšera odletí dozadu, hrdina na konci poskočí", () => {
    expect(monsterPose(IMPACT_AT + 0.3, "win").z).toBeLessThan(-0.4);
    expect(heroPose(IMPACT_AT + 0.9, "win", 1).y).toBeGreaterThan(0.1);
  });

  it("na dálku se hrdina nevrhá dopředu", () => {
    for (let t = 0; t < STRIKE_TIME; t += 0.05) expect(heroPose(t, "win", 1, true).z).toBeLessThanOrEqual(0);
  });

  it("otřes kamery hned po zásahu nejsilnější, pak utichne", () => {
    expect(shakeAmount(0)).toBeGreaterThan(shakeAmount(0.2));
    expect(shakeAmount(0.4)).toBe(0);
    expect(shakeAmount(-0.1)).toBe(0);
  });
});
