import { describe, expect, it } from "vitest";
import { maskOf, TILE_IDS, type Edge } from "@game/shared";
import { cellEdge, edgeDir, FLOOR_Y, tileColumns } from "./tileLayout.ts";
import { TILE_CELLS, SIZE } from "./style.ts";

describe("procedurální dlaždice (krok 4.8)", () => {
  it("37 sloupků, na každé hraně přesně 2 okrajové, 6 rohů", () => {
    expect(TILE_CELLS).toHaveLength(37);
    const perEdge = [0, 0, 0, 0, 0, 0];
    let corners = 0;
    for (const c of TILE_CELLS.filter((c) => c.ring === SIZE.tileRings)) {
      const e = cellEdge(c);
      if (e === null) corners++;
      else perEdge[e]++;
    }
    expect(perEdge).toEqual([2, 2, 2, 2, 2, 2]);
    expect(corners).toBe(6);
  });

  it("okrajové sloupky hrany leží ve směru té hrany (0 = sever = −z)", () => {
    expect(edgeDir(0).z).toBeCloseTo(-1);
    for (const c of TILE_CELLS) {
      const e = cellEdge(c);
      if (e === null) continue;
      const d = edgeDir(e);
      expect((c.x * d.x + c.z * d.z) / Math.hypot(c.x, c.z)).toBeGreaterThan(0.85);
    }
  });

  it("otevřená hrana = průchod v úrovni podlahy, zavřená = zeď", () => {
    const cols = tileColumns("chodba", maskOf([0, 3]), "1,0");
    for (const c of cols.filter((c) => c.edge !== null)) {
      const open = c.edge === 0 || c.edge === 3;
      expect(c.kind).toBe(open ? "path" : "wall");
      if (open) expect(c.h).toBeLessThan(FLOOR_Y + 0.1);
      else expect(c.h).toBeGreaterThan(SIZE.wall - 0.01);
    }
  });

  it("chodba má mimo cestu kamenné bloky, síň ne; střed je vždy podlaha", () => {
    expect(tileColumns("chodba", maskOf([0, 3]), "a").some((c) => c.kind === "rubble")).toBe(true);
    expect(tileColumns("sin", maskOf([0, 1, 3, 4]), "a").some((c) => c.kind === "rubble")).toBe(false);
    for (const def of TILE_IDS) {
      const center = tileColumns(def, maskOf([0, 2, 4] as Edge[]), "x").find((c) => c.ring === 0)!;
      expect(center.h).toBe(FLOOR_Y);
    }
  });

  it("stejné pole vypadá vždy stejně, jiné pole jinak; zamoření změní barvu", () => {
    const a = tileColumns("doupe", maskOf([0, 2]), "3,-1");
    expect(tileColumns("doupe", maskOf([0, 2]), "3,-1")).toEqual(a);
    expect(tileColumns("doupe", maskOf([0, 2]), "0,2")).not.toEqual(a);
    expect(tileColumns("doupe", maskOf([0, 2]), "3,-1", true)[0].color).not.toBe(a[0].color);
  });
});
