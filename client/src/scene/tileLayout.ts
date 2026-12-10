/**
 * Procedurální dílky krajiny (pravidla 4.0): z typu dílku a jeho hran spočítá sloupky a ozdoby.
 * Čistá funkce bez three.js scény → dá se testovat a stejný dílek vypadá vždy stejně.
 *
 *  - terén podle surovin: louka (houby) = světlá tráva s houbami, les = stromy, skály = balvany;
 *    dílek se dvěma surovinami je napůl jedno, napůl druhé,
 *  - ze středu vede k volným hranám vyšlapaná cesta,
 *  - hrana s roklí = tmavá propast na okraji (tudy se nechodí),
 *  - Stará brána = kamenné náměstí se zbytky sloupů, Královnino doupě = fialová zkažená půda.
 */
import { TILES, edgesOf, hasEdge, type Edge, type EdgeMask, type TileDefId } from "@game/shared";
import { SIZE, TILE_CELLS, noise, palette, type Cell } from "./style.ts";

export type ColumnKind = "grass" | "forest" | "rock" | "path" | "chasm" | "plaza" | "ruin" | "lair";
export type Column = Cell & { h: number; color: string; kind: ColumnKind; edge: Edge | null };

type TilePalette = { floor: string; wall: string; glow?: string; accent?: string };
export const tilePalette = (def: TileDefId): TilePalette => (palette.tiles as Record<string, TilePalette>)[def];

type Terrain = "grass" | "forest" | "rock";
const TERRAIN_OF: Record<string, Terrain> = { houby: "grass", drevo: "forest", kamen: "rock" };

/** Terén dílku podle surovin (pořadí = jak jsou napsané v definici). */
export function tileTerrains(def: TileDefId): Terrain[] {
  return Object.keys(TILES[def].res).map((r) => TERRAIN_OF[r]);
}

/** Výška trávy ve středu dílku – sem se stavějí figurky. */
export const FLOOR_Y = SIZE.floor;
/** Kvůli starším modulům (efekty) – voda už na dílcích není. */
export const WATER_Y = SIZE.floor - 0.09;

const R = SIZE.tileRings;
const STEP = Math.sqrt(3) * SIZE.hex;

/** Směr hrany e ve scéně (x, z): 0 = sever (−z), dál po směru hodinových ručiček. */
export function edgeDir(e: Edge): { x: number; z: number } {
  const a = (-90 + 60 * e) * (Math.PI / 180);
  return { x: Math.cos(a), z: Math.sin(a) };
}

/** Ke které hraně patří okrajový sloupek (null = roh nebo vnitřek). */
export function cellEdge(c: Cell): Edge | null {
  const s = -c.q - c.r;
  if (c.ring !== R || c.q === 0 || c.r === 0 || s === 0) return null;
  const deg = (Math.atan2(c.z, c.x) * 180) / Math.PI;
  return (((Math.round((deg + 90) / 60) % 6) + 6) % 6) as Edge;
}

/** Nejbližší hrana k sloupku (podle úhlu) – i pro rohy a vnitřek. */
function nearestEdge(c: Cell): Edge {
  const deg = (Math.atan2(c.z, c.x) * 180) / Math.PI;
  return (((Math.round((deg + 90) / 60) % 6) + 6) % 6) as Edge;
}

function distToPath(c: Cell, e: Edge): number {
  const d = edgeDir(e);
  const len = R * STEP;
  const t = Math.max(0, Math.min(len, c.x * d.x + c.z * d.z));
  return Math.hypot(c.x - d.x * t, c.z - d.z * t);
}

const pickColor = (list: readonly string[], n: number) => list[Math.floor(n * list.length) % list.length];

function mix(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const ch = (s: number) => Math.round(((pa >> s) & 255) * (1 - t) + ((pb >> s) & 255) * t);
  return `#${[16, 8, 0].map((s) => ch(s).toString(16).padStart(2, "0")).join("")}`;
}

const seedOf = (seed: string) => [...seed].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) % 9973, 7);

/** Terén konkrétního sloupku (u dvojitých dílků dělí dílek přímka středem, natočená podle pole). */
function terrainAt(c: Cell, terrains: Terrain[], s: number): Terrain {
  if (terrains.length < 2) return terrains[0] ?? "grass";
  const a = (s % 6) * (Math.PI / 3) + Math.PI / 6;
  return c.x * Math.cos(a) + c.z * Math.sin(a) >= 0 ? terrains[0] : terrains[1];
}

/** Sloupky jednoho dílku. `seed` = klíč pole. */
export function tileColumns(def: TileDefId, openings: EdgeMask, seed: string): Column[] {
  const T = palette.terrain;
  const s = seedOf(seed);
  const open = edgesOf(openings);
  const terrains = tileTerrains(def);
  const pathDist = (c: Cell) => (open.length ? Math.min(...open.map((e) => distToPath(c, e))) : 99);
  // hodně průchodů = užší cestičky, ať dílku vládne louka / les / skály
  const pathW = open.length > 3 ? 0.3 : 0.55;
  return TILE_CELLS.map((c) => {
    const n1 = noise(c.q, c.r, s), n2 = noise(c.r, c.q, s + 1);
    const edge = cellEdge(c);
    const rimEdge = c.ring === R ? (edge ?? nearestEdge(c)) : null;
    let kind: ColumnKind;
    if (rimEdge !== null && !hasEdge(openings, rimEdge) && (edge !== null || !hasEdge(openings, ((rimEdge + 1) % 6) as Edge) || !hasEdge(openings, ((rimEdge + 5) % 6) as Edge))) kind = "chasm";
    else if (def === "brana") kind = c.ring === R && edge === null ? "ruin" : "plaza";
    else if (def === "srdce") kind = pathDist(c) < STEP * 0.6 || c.ring === 0 ? "path" : c.ring >= 2 && n1 > 0.55 ? "rock" : "lair";
    else if (c.ring === 0 || pathDist(c) < STEP * pathW || (edge !== null && hasEdge(openings, edge))) kind = "path";
    else kind = terrainAt(c, terrains, s);

    let h: number, color: string;
    switch (kind) {
      case "chasm": h = 0.04; color = mix(T.chasm, T.cliff, n2 * 0.35); break;
      case "ruin": h = SIZE.wall + 0.2 + n1 * 0.35; color = mix(T.ruin, "#ffffff", n2 * 0.15); break;
      case "plaza": h = FLOOR_Y + (c.ring === 0 ? 0 : (n1 - 0.5) * 0.03); color = pickColor(T.plaza, n2); break;
      case "lair": h = FLOOR_Y + (n1 - 0.5) * 0.06; color = pickColor(T.lair, n2); break;
      case "rock": h = FLOOR_Y + 0.08 + n1 * 0.32; color = pickColor(T.rock, n2); break;
      case "forest": h = FLOOR_Y + (n1 - 0.5) * 0.05; color = pickColor(T.forest, n2); break;
      case "path": {
        h = FLOOR_Y - 0.01 + (c.ring === 0 ? 0 : (n1 - 0.5) * 0.02);
        const ground = def === "brana" || def === "srdce" ? null : terrainAt(c, terrains, s);
        const under = ground === "forest" ? T.forest : ground === "rock" ? T.rock : T.grass;
        color = ground ? mix(pickColor(T.path, n2), pickColor(under, n1), 0.3) : pickColor(T.path, n2);
        break;
      }
      default: h = FLOOR_Y + (n1 - 0.5) * 0.04; color = pickColor(T.grass, n2);
    }
    // okraj u rokle: zlomená hrana (o kus níž, hnědá hlína)
    if (kind !== "chasm" && c.ring === R - 1 && open.length < 6) {
      const e = nearestEdge(c);
      if (!hasEdge(openings, e) && kind !== "path") { h -= 0.05; color = mix(color, T.cliff, 0.35); }
    }
    return { ...c, h, color, kind, edge };
  });
}

// ------------------------------------------------------------------ ozdoby
/** Houba na louce: poloha, výška třeně, poloměr klobouku, barva. */
export type GiantMushroom = { x: number; z: number; h: number; r: number; color: string; tilt: number; turn: number };
/** Strom v lese: kmen a dvě patra koruny. */
export type Tree = { x: number; z: number; h: number; r: number; color: string; turn: number };
/** Balvan na skalách. */
export type Boulder = { x: number; y: number; z: number; s: number; color: string; turn: number };
export type TileDecor = { mushrooms: GiantMushroom[]; trees: Tree[]; boulders: Boulder[] };

/** Co na dílku roste a leží: houby na louce, stromy v lese, balvany na skalách. Deterministické. */
export function tileDecor(def: TileDefId, cols: readonly Column[], seed: string): TileDecor {
  const T = palette.terrain;
  const s = seedOf(seed);
  const big = TILES[def].tier === 2;
  const mushrooms: GiantMushroom[] = [], trees: Tree[] = [], boulders: Boulder[] = [];
  const spots = (kind: ColumnKind) => cols.filter((c) => c.kind === kind && c.ring >= 1)
    .sort((a, b) => noise(a.q, a.r, s + 17) - noise(b.q, b.r, s + 17));
  const far = (x: number, z: number, list: { x: number; z: number }[], d: number) => list.every((o) => Math.hypot(o.x - x, o.z - z) >= d);
  for (const c of spots("forest")) {
    if (trees.length >= (big ? 11 : 7)) break;
    const x = c.x + (noise(c.r, c.q, s + 12) - 0.5) * 0.25, z = c.z + (noise(c.q, c.r, s + 13) - 0.5) * 0.25;
    if (!far(x, z, trees, 0.55)) continue;
    const n = noise(c.q * 3, c.r * 5, s + 11);
    trees.push({ x, z, h: 0.7 + n * 0.55, r: 0.3 + n * 0.12, color: pickColor(T.leaves, noise(c.q, c.r, s + 14)), turn: n * 6.28 });
  }
  for (const c of spots("grass")) {
    if (mushrooms.length >= (big ? 9 : 5)) break;
    const x = c.x + (noise(c.r, c.q, s + 22) - 0.5) * 0.3, z = c.z + (noise(c.q, c.r, s + 23) - 0.5) * 0.3;
    if (!far(x, z, mushrooms, 0.45)) continue;
    const n = noise(c.q * 3, c.r * 5, s + 21);
    mushrooms.push({
      x, z, h: 0.16 + n * (big ? 0.3 : 0.18), r: 0.12 + n * 0.1, color: pickColor(T.cap, noise(c.q, c.r, s + 24)),
      tilt: (noise(c.q + 1, c.r, s + 25) - 0.5) * 0.3, turn: n * 6.28,
    });
  }
  for (const c of spots("rock")) {
    if (boulders.length >= (big ? 9 : 5)) break;
    if (!far(c.x, c.z, boulders, 0.6)) continue;
    const n = noise(c.q * 7, c.r * 3, s + 31);
    boulders.push({ x: c.x, y: c.h, z: c.z, s: 0.22 + n * 0.22, color: pickColor(T.boulder, noise(c.r, c.q, s + 32)), turn: n * 6.28 });
  }
  return { mushrooms, trees, boulders };
}

// ------------------------------------------------------------------ odkrytí dlaždice (krok 4.9)
/** Délka vyjetí jednoho sloupku a největší zpoždění mezi prvním a posledním (s). */
export const RISE_TIME = 0.42;
export const STAGGER = 0.55;
export const REVEAL_TIME = RISE_TIME + STAGGER;

/**
 * Zpoždění sloupku: dlaždice se „vyskládá“ od hrany, ze které hrdina přišel (`from`), k protější.
 * Bez směru jde od středu ven. Malý šum, ať to nevypadá jako stroj.
 */
export function revealDelay(c: Cell, from: Edge | null, seed = 0): number {
  const span = SIZE.tileRings * STEP;
  let t: number;
  if (from === null) t = c.ring / SIZE.tileRings;
  else {
    const d = edgeDir(from);
    t = (span - (c.x * d.x + c.z * d.z)) / (2 * span); // u hrany příchodu 0, naproti 1
  }
  return Math.max(0, Math.min(1, t * 0.85 + noise(c.q, c.r, seed + 3) * 0.15)) * STAGGER;
}

/** easeOutBack – vyjede s lehkým přestřelem a usadí se. */
const easeOutBack = (x: number) => 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2;

/** Poloha sloupku v čase `t` (s) od začátku odkrytí: posun v ose y a výška. Na konci přesně (0, h). */
export function revealPose(col: Column, t: number, delay: number): { y: number; h: number; visible: boolean } {
  const x = (t - delay) / RISE_TIME;
  if (x <= 0) return { y: -1.2, h: col.h * 0.3, visible: false };
  if (x >= 1) return { y: 0, h: col.h, visible: true };
  const e = easeOutBack(x);
  return { y: -1.2 * (1 - e), h: col.h * (0.3 + 0.7 * Math.min(e, 1.08)), visible: true };
}
