import { describe, expect, it } from "vitest";
import { maskOf, TILE_IDS, type Edge } from "@game/shared";
import { cellEdge, edgeDir, FLOOR_Y, REVEAL_TIME, revealDelay, revealPose, STAGGER, tileColumns, tileDecor } from "./tileLayout.ts";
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
      expect(c.kind).toBe(open ? "path" : "rock"); // chodba je v horách: zavřená hrana = skalní hřeben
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

describe("hory a stezky (pravidla 10.1)", () => {
  it("průsmyk: stezka ze středu k průchodům, dál od ní vysoké štíty", () => {
    const cols = tileColumns("prusmyk", maskOf([0, 1]), "2,-1");
    const rock = cols.filter((c) => c.kind === "rock");
    expect(rock.length).toBeGreaterThan(12);
    expect(Math.max(...rock.map((c) => c.h))).toBeGreaterThan(SIZE.wall + 0.5);
    for (const c of cols.filter((c) => c.edge === 0 || c.edge === 1)) expect(c.kind).toBe("path");
  });
  it("postavené místnosti mají rovné zdi, ne skály", () => {
    expect(tileColumns("svatyne", maskOf([0, 2, 4]), "a").some((c) => c.kind === "rock")).toBe(false);
    expect(tileColumns("svatyne", maskOf([0, 2, 4]), "a").some((c) => c.kind === "wall")).toBe(true);
  });
});

describe("odkrytí dlaždice (krok 4.9)", () => {
  const cols = tileColumns("chodba", maskOf([0, 3]), "0,-1");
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

describe("podzemní divočina", () => {
  it("háj má obří houby, potok vodu mimo cestu, střed zůstane suchý pro figurky", () => {
    const haj = tileColumns("haj", maskOf([0, 3]), "2,1");
    expect(tileDecor("haj", haj, "2,1").mushrooms.length).toBeGreaterThanOrEqual(2);
    const potok = tileColumns("potok", maskOf([0, 3]), "1,1");
    const d = tileDecor("potok", potok, "1,1");
    expect(d.water.length).toBeGreaterThan(4);
    expect(potok.find((c) => c.ring === 0)!.kind).toBe("floor");
    expect(tileDecor("chodba", tileColumns("chodba", maskOf([0, 3]), "0,1"), "0,1").water).toHaveLength(0);
  });
});
