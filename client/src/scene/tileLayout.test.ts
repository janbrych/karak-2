import { describe, expect, it } from "vitest";
import { maskOf, TILE_IDS, type Edge } from "@game/shared";
import { cellEdge, edgeDir, FLOOR_Y, REVEAL_TIME, revealDelay, revealPose, STAGGER, tileColumns, tileDecor } from "./tileLayout.ts";
import { TILE_CELLS, SIZE } from "./style.ts";

describe("procedurální dílky", () => {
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

  it("otevřená hrana = cesta v úrovni podlahy, zavřená = rokle", () => {
    const cols = tileColumns("louka", maskOf([0, 3]), "1,0");
    for (const c of cols.filter((c) => c.edge !== null)) {
      const open = c.edge === 0 || c.edge === 3;
      expect(c.kind).toBe(open ? "path" : "chasm");
      if (open) expect(c.h).toBeLessThan(FLOOR_Y + 0.1);
      else expect(c.h).toBeLessThan(FLOOR_Y - 0.1);
    }
  });

  it("úplně otevřený dílek nemá rokli; střed je vždy v úrovni podlahy", () => {
    expect(tileColumns("les", maskOf([0, 1, 2, 3, 4, 5]), "a").some((c) => c.kind === "chasm")).toBe(false);
    for (const def of TILE_IDS) {
      const center = tileColumns(def, maskOf([0, 2, 4] as Edge[]), "x").find((c) => c.ring === 0)!;
      expect(Math.abs(center.h - FLOOR_Y)).toBeLessThan(0.02);
    }
  });

  it("stejné pole vypadá vždy stejně, jiné pole jinak", () => {
    const a = tileColumns("les_skaly", maskOf([0, 2]), "3,-1");
    expect(tileColumns("les_skaly", maskOf([0, 2]), "3,-1")).toEqual(a);
    expect(tileColumns("les_skaly", maskOf([0, 2]), "0,2")).not.toEqual(a);
  });
});

describe("krajina podle surovin", () => {
  it("les má stromy, skály balvany, louka houby", () => {
    const all = maskOf([0, 1, 2, 3, 4, 5]);
    const les = tileColumns("hvozd", all, "2,1");
    expect(tileDecor("hvozd", les, "2,1").trees.length).toBeGreaterThanOrEqual(4);
    expect(tileColumns("lom", all, "1,1").some((c) => c.kind === "rock")).toBe(true);
    const louka = tileColumns("velka_louka", all, "0,1");
    expect(louka.filter((c) => c.kind === "grass").length).toBeGreaterThan(10);
  });
});

describe("odkrytí dlaždice (krok 4.9)", () => {
  const cols = tileColumns("louka", maskOf([0, 3]), "0,-1");
  it("začíná pod zemí a končí přesně v cílové poloze", () => {
    for (const c of cols) {
      const d = revealDelay(c, 3, 1);
      expect(revealPose(c, 0, d).visible).toBe(false);
      expect(revealPose(c, REVEAL_TIME + 0.01, d)).toEqual({ y: 0, h: c.h, visible: true });
    }
  });
  it("sloupky u hrany příchodu vyjedou dřív než na protější straně", () => {
    const near = cols.filter((c) => c.edge === 3).map((c) => revealDelay(c, 3));
    const far = cols.filter((c) => c.edge === 0).map((c) => revealDelay(c, 3));
    expect(Math.max(...near)).toBeLessThan(Math.min(...far));
    for (const c of cols) expect(revealDelay(c, 3)).toBeLessThanOrEqual(STAGGER);
  });
  it("bez směru jde od středu ven", () => {
    const center = cols.find((c) => c.ring === 0)!;
    expect(revealDelay(center, null)).toBeLessThan(0.15 * STAGGER + 1e-9);
  });
});

