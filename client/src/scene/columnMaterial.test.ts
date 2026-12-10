import { describe, expect, it } from "vitest";
import { columnShade } from "./columnMaterial.ts";

describe("zapečené stínění sloupků", () => {
  it("podlaha u vysoké stěny je tmavší než volná podlaha, stěna se neztmaví", () => {
    const cols = [
      { q: 0, r: 0, h: 0.35 }, // podlaha u stěny
      { q: 1, r: 0, h: 0.9 }, // stěna
      { q: -3, r: 0, h: 0.35 }, // podlaha bez sousedů
    ];
    const [nearWall, wall, free] = columnShade(cols);
    expect(nearWall).toBeLessThan(0.9);
    expect(wall).toBe(1);
    expect(free).toBe(1);
  });

  it("ztmavení má spodní mez (i v koutě mezi stěnami)", () => {
    const cols = [{ q: 0, r: 0, h: 0 }, ...[[1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]].map(([q, r]) => ({ q, r, h: 2 }))];
    expect(columnShade(cols)[0]).toBeCloseTo(0.74); // měkčí stínění (grafika 3.2)
  });
});
