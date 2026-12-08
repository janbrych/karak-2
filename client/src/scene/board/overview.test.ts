import { describe, expect, it } from "vitest";
import { boardBounds, fitDistance } from "./overview.ts";

describe("celá deska", () => {
  it("jedna dlaždice: střed v ní, poloměr = dlaždice", () => {
    expect(boardBounds(["0,0"], 2)).toEqual({ x: 0, z: 0, r: 2 });
  });

  it("dvě dlaždice: střed mezi nimi, obě uvnitř kruhu", () => {
    const b = boardBounds(["0,-1", "0,1"], 2); // nad sebou, středy ±2√3
    expect(b.x).toBeCloseTo(0);
    expect(b.z).toBeCloseTo(0);
    expect(b.r).toBeCloseTo(2 * Math.sqrt(3) + 2);
  });

  it("prázdná deska nespadne", () => {
    expect(boardBounds([], 2).r).toBe(2);
  });

  it("úzká obrazovka (na výšku) potřebuje kameru dál", () => {
    expect(fitDistance(10, 45, 0.5)).toBeGreaterThan(fitDistance(10, 45, 1.6));
    expect(fitDistance(10, 45, 1.6)).toBeGreaterThan(10);
  });
});
