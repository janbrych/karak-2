/**
 * Procedurální dlaždice (krok 4.8): z typu dlaždice a jejích průchodů spočítá sloupky.
 * Čistá funkce bez three.js scény → dá se testovat a stejná dlaždice vypadá vždy stejně.
 *
 *  - vnitřek (kruhy 0–2) = podlaha, mírně nerovná,
 *  - okraj (kruh 3): rohy = vyšší pilíře, na každé hraně 2 sloupky → zeď, nebo průchod (podlaha),
 *  - úzké dlaždice (chodby, doupata, průsmyky…): cesta ze středu k průchodům, kolem ní sutě a dál **hory** –
 *    skalní štíty, přes které se nejde (jako cesty v krajině: kudy vede stezka, tudy se chodí),
 *  - zavřené hrany přírodních dlaždic = skalní hřebeny nerovné výšky, ne rovná zeď.
 */
import { edgesOf, hasEdge, type Edge, type EdgeMask, type TileDefId } from "@game/shared";
import { SIZE, TILE_CELLS, noise, palette, type Cell } from "./style.ts";

export type ColumnKind = "floor" | "path" | "rubble" | "wall" | "pillar" | "water" | "rock";
export type Column = Cell & { h: number; color: string; kind: ColumnKind; edge: Edge | null };

type TilePalette = { floor: string; wall: string; glow?: string; accent?: string };
export const tilePalette = (def: TileDefId): TilePalette => (palette.tiles as Record<string, TilePalette>)[def];

/** Typy dlaždic, které jsou chodbou (kolem cesty kámen), ostatní jsou otevřené síně. */
export const NARROW: ReadonlySet<TileDefId> = new Set(["chodba", "rozcesti", "doupe", "straznice", "pokladnice", "koren", "prusmyk"]);

/** Postavené místnosti (rovné zdi a pilíře); všude jinde jsou zavřené hrany skály. */
const BUILT: ReadonlySet<TileDefId> = new Set(["brana", "svatyne", "srdce", "pokladnice", "straznice"]);

/** Jak vysoké jsou hory (průsmyk má nejvyšší štíty). */
const MOUNTAIN: Partial<Record<TileDefId, number>> = { prusmyk: 1.35, doupe: 1.1, chodba: 1, rozcesti: 1, koren: 1 };

/** Hladina vody (potok, louže) – kousek pod podlahou. */
export const WATER_Y = SIZE.floor - 0.09;

/** Výška podlahy ve středu dlaždice – sem se stavějí figurky. */
export const FLOOR_Y = SIZE.floor;

const R = SIZE.tileRings;
const STEP = Math.sqrt(3) * SIZE.hex; // vzdálenost sousedních sloupků

/** Směr hrany e ve scéně (x, z): 0 = sever (−z), dál po směru hodinových ručiček. */
export function edgeDir(e: Edge): { x: number; z: number } {
  const a = (-90 + 60 * e) * (Math.PI / 180);
  return { x: Math.cos(a), z: Math.sin(a) };
}

/** Ke které hraně patří okrajový sloupek (null = roh nebo vnitřek). */
export function cellEdge(c: Cell): Edge | null {
  const s = -c.q - c.r;
  if (c.ring !== R || c.q === 0 || c.r === 0 || s === 0) return null; // rohy mají jednu souřadnici 0
  const deg = (Math.atan2(c.z, c.x) * 180) / Math.PI;
  return (((Math.round((deg + 90) / 60) % 6) + 6) % 6) as Edge;
}

/** Vzdálenost bodu od úsečky ze středu ve směru hrany (délka = k okraji). */
function distToPath(c: Cell, e: Edge): number {
  const d = edgeDir(e);
  const len = R * STEP;
  const t = Math.max(0, Math.min(len, c.x * d.x + c.z * d.z));
  return Math.hypot(c.x - d.x * t, c.z - d.z * t);
}

function shade(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v * (1 + amount))));
  return `#${[(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => f(v).toString(16).padStart(2, "0")).join("")}`;
}

function mix(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const ch = (s: number) => Math.round(((pa >> s) & 255) * (1 - t) + ((pb >> s) & 255) * t);
  return `#${[16, 8, 0].map((s) => ch(s).toString(16).padStart(2, "0")).join("")}`;
}

/** Sloupky jedné dlaždice. `seed` = klíč pole (stejné pole → stejné nerovnosti). */
export function tileColumns(def: TileDefId, openings: EdgeMask, seed: string, infected = false): Column[] {
  const pal = tilePalette(def);
  const s = [...seed].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) % 9973, 7);
  const open = edgesOf(openings);
  const narrow = NARROW.has(def);
  const rocky = !BUILT.has(def);
  const peaks = MOUNTAIN[def] ?? 0;
  const tall = def === "srdce" ? 1.5 : 1;
  const pathDist = (c: Cell) => Math.min(...open.map((e) => distToPath(c, e)));
  return TILE_CELLS.map((c) => {
    const n1 = noise(c.q, c.r, s), n2 = noise(c.r, c.q, s + 1);
    const edge = cellEdge(c);
    let kind: ColumnKind;
    if (c.ring === R) kind = edge === null ? "pillar" : hasEdge(openings, edge) ? "path" : "wall";
    else if (c.ring === 0) kind = "floor";
    else if (narrow && peaks > 0 && pathDist(c) > STEP * 1.2) kind = "rock";
    else if (narrow && pathDist(c) > STEP * 0.75) kind = "rubble";
    else kind = narrow ? "path" : "floor";
    // přírodní dlaždice: zavřená hrana i roh u ní = skalní hřeben
    if (rocky && (kind === "wall" || (kind === "pillar" && pathDist(c) > STEP * 0.9))) kind = "rock";
    // podzemní potok: voda všude mimo cestu (cesta je kamenná hráz, uprostřed ostrůvek pro figurky)
    if (def === "potok" && c.ring > 0 && c.ring < R && open.every((e) => distToPath(c, e) > STEP * 0.6)) kind = "water";
    // velká síň: občas louže
    if (def === "sin" && c.ring === 2 && noise(c.q + 3, c.r - 2, s) > 0.8 && open.every((e) => distToPath(c, e) > STEP * 0.6)) kind = "water";

    let h: number, color: string;
    switch (kind) {
      case "pillar": h = (SIZE.wall + 0.14 + n1 * 0.16) * tall; color = shade(pal.wall, -0.3 + n2 * 0.08); break;
      case "wall": h = (SIZE.wall + n1 * 0.15) * tall; color = shade(pal.wall, -0.22 + n2 * 0.12); break;
      case "rock": {
        // hora: čím dál od stezky, tím výš; nahoře světlý minerál (podzemní „sníh“)
        const far = Math.min(1, Math.max(0, (pathDist(c) - STEP) / (STEP * 1.8)));
        const lift = Math.max(peaks, 0.75);
        h = (SIZE.wall + far * 0.55 * lift + n1 * 0.32 * lift) * tall;
        const R0 = palette.rock;
        color = mix(mix(R0.dark, R0.base, 0.45 + n2 * 0.55), pal.wall, 0.3);
        if (h > SIZE.wall + 0.55) color = mix(color, R0.peak, Math.min(0.45, (h - SIZE.wall - 0.55) * 1.2));
        break;
      }
      case "rubble": h = SIZE.floor + 0.1 + n1 * 0.16; color = shade(mix(pal.wall, palette.stone.moss, 0.25), -0.05 + n2 * 0.1); break;
      case "water": h = WATER_Y - 0.02; color = mix(palette.water.deep, palette.water.shallow, n2 * 0.6); break;
      default: {
        // nerovná dlažba: dál od středu (kde stojí figurky) víc – deska nevypadá jako rovná deska
        h = c.ring === 0 ? FLOOR_Y : SIZE.floor + (n1 - 0.5) * (c.ring === 1 ? 0.03 : 0.06);
        color = shade(pal.floor, 0.12 + (n2 - 0.5) * 0.08);
        if (pal.accent && kind !== "path" && c.ring > 0 && noise(c.q + 9, c.r, s) > 0.82) color = pal.accent;
        if (kind === "path") color = shade(color, 0.12); // vyšlapaná cesta je světlejší
      }
    }
    if (infected) color = mix(color, palette.spore.infected, 0.28);
    return { ...c, h, color, kind, edge };
  });
}

// ------------------------------------------------------------------ ozdoby (podzemní divočina)
/** Obří houba: poloha, výška třeně, poloměr klobouku, barva. */
export type GiantMushroom = { x: number; z: number; h: number; r: number; color: string; tilt: number; turn: number };
/** Chomáč svítícího mechu na vršku sloupku. */
export type MossTuft = { x: number; y: number; z: number; s: number };
/** Skalní štít na vršku horského sloupku: low-poly šestiboký jehlan, nahoře světlá špička. */
export type Peak = { x: number; y: number; z: number; h: number; color: string; snow: boolean };
export type TileDecor = { mushrooms: GiantMushroom[]; moss: MossTuft[]; water: Column[]; peaks: Peak[] };

const MUSHROOM_COLORS = [palette.mushroom.purple, palette.mushroom.turquoise, palette.mushroom.orange, palette.mushroom.red];

/**
 * Co na dlaždici roste: Houbový háj = obří houby (podzemní „stromy“), úzké chodby = menší houby v sutinách,
 * stěny = svítící mech. Deterministické podle pole – stejné pole vypadá vždycky stejně.
 */
export function tileDecor(def: TileDefId, cols: readonly Column[], seed: string): TileDecor {
  const s = [...seed].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) % 9973, 7);
  const mushrooms: GiantMushroom[] = [];
  const add = (c: Column, big: boolean, i: number) => {
    const n = noise(c.q * 3 + i, c.r * 5, s + 11);
    mushrooms.push({
      x: c.x + (noise(c.r, c.q, s + 12) - 0.5) * 0.2, z: c.z + (noise(c.q, c.r, s + 13) - 0.5) * 0.2,
      h: big ? 0.75 + n * 0.85 : 0.22 + n * 0.22, r: big ? 0.32 + n * 0.3 : 0.12 + n * 0.08,
      color: MUSHROOM_COLORS[Math.floor(noise(c.q, c.r, s + 14) * MUSHROOM_COLORS.length) % MUSHROOM_COLORS.length],
      tilt: (noise(c.q + 1, c.r, s + 15) - 0.5) * 0.35, turn: noise(c.q, c.r + 1, s + 16) * Math.PI * 2,
    });
  };
  if (def === "haj") {
    // obří houby na volné podlaze mimo cestu a střed, aspoň kousek od sebe
    const spots = cols.filter((c) => c.ring >= 2 && (c.kind === "floor" || c.kind === "rubble"))
      .sort((a, b) => noise(a.q, a.r, s + 17) - noise(b.q, b.r, s + 17));
    for (const c of spots) {
      if (mushrooms.length >= 5) break;
      if (mushrooms.some((m) => Math.hypot(m.x - c.x, m.z - c.z) < 0.85)) continue;
      add(c, true, mushrooms.length);
    }
  } else if (NARROW.has(def) || def === "zamoreny") {
    const rubble = cols.filter((c) => c.kind === "rubble" && noise(c.q, c.r, s + 18) > 0.62);
    rubble.slice(0, 3).forEach((c, i) => add(c, false, i));
  }
  // svítící mech na stěnách (v háji a u potoka víc)
  const lush = def === "haj" || def === "potok" || def === "koren";
  const moss = cols.filter((c) => (c.kind === "wall" || c.kind === "pillar" || (c.kind === "rock" && c.h < SIZE.wall + 0.5)) && noise(c.q - 4, c.r + 7, s + 19) > (lush ? 0.45 : 0.78))
    .map((c) => ({ x: c.x, y: c.h, z: c.z, s: 0.6 + noise(c.q, c.r, s + 20) * 0.6 }));
  // hory: na vyšších skalních sloupcích štíty (nejvyšší dostanou světlou špičku)
  const peaks = cols.filter((c) => c.kind === "rock" && c.h > SIZE.wall + 0.3)
    .map((c) => {
      const tall = c.h - SIZE.wall;
      return { x: c.x, y: c.h, z: c.z, h: 0.12 + tall * 0.38 + noise(c.q + 2, c.r, s + 21) * 0.1, color: c.color, snow: tall > 0.6 };
    });
  return { mushrooms, moss, water: cols.filter((c) => c.kind === "water"), peaks };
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
