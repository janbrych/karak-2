/**
 * Hexagonová mřížka dlaždic (velké hexy s plochým vrchem), axiální souřadnice q, r.
 *
 * Hrany dlaždice číslujeme 0–5 po směru hodinových ručiček, 0 = nahoře
 * (v pravidlech 1–6). Hrana `e` sousedí s dlaždicí ve směru DIRS[e].
 */
export type Hex = { q: number; r: number };
export type HexKey = `${number},${number}`;
export type Edge = 0 | 1 | 2 | 3 | 4 | 5;

export const EDGES: readonly Edge[] = [0, 1, 2, 3, 4, 5];

/** Směry k sousedům pro hrany 0..5 (sever, SV, JV, jih, JZ, SZ). */
export const DIRS: readonly Hex[] = [
  { q: 0, r: -1 },
  { q: 1, r: -1 },
  { q: 1, r: 0 },
  { q: 0, r: 1 },
  { q: -1, r: 1 },
  { q: -1, r: 0 },
];

export const ORIGIN: Hex = { q: 0, r: 0 };

export function hexKey(h: Hex): HexKey {
  return `${h.q},${h.r}`;
}

export function parseKey(k: HexKey): Hex {
  const [q, r] = k.split(",").map(Number);
  return { q, r };
}

export function neighbor(h: Hex, e: Edge): Hex {
  return { q: h.q + DIRS[e].q, r: h.r + DIRS[e].r };
}

export function opposite(e: Edge): Edge {
  return ((e + 3) % 6) as Edge;
}

export function hexDistance(a: Hex, b: Hex): number {
  const dq = a.q - b.q;
  const dr = a.r - b.r;
  return (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2;
}

/** Hrana, přes kterou se z `a` dostanu na sousední `b` (nebo null, když nesousedí). */
export function edgeBetween(a: Hex, b: Hex): Edge | null {
  for (const e of EDGES) {
    const n = neighbor(a, e);
    if (n.q === b.q && n.r === b.r) return e;
  }
  return null;
}

// ---------------------------------------------------------------- průchody jako bitová maska
/** Průchody dlaždice: bit `e` = 1, když je na hraně `e` průchod. */
export type EdgeMask = number;

export function maskOf(edges: readonly Edge[]): EdgeMask {
  let m = 0;
  for (const e of edges) m |= 1 << e;
  return m;
}

export function edgesOf(mask: EdgeMask): Edge[] {
  return EDGES.filter((e) => mask & (1 << e));
}

export function hasEdge(mask: EdgeMask, e: Edge): boolean {
  return (mask & (1 << e)) !== 0;
}

/** Otočení dlaždice o `steps` × 60° po směru hodin. */
export function rotateMask(mask: EdgeMask, steps: number): EdgeMask {
  const s = ((steps % 6) + 6) % 6;
  return ((mask << s) | (mask >> (6 - s))) & 0b111111;
}

/** Všechna natočení vzoru, při kterých je průchod na hraně `entry`. */
export function rotationsWithEdge(pattern: EdgeMask, entry: Edge): number[] {
  const out: number[] = [];
  for (let s = 0; s < 6; s++) if (hasEdge(rotateMask(pattern, s), entry)) out.push(s);
  return out;
}

// ---------------------------------------------------------------- 3D pozice
/** Střed dlaždice ve světových souřadnicích (x, z) pro hex s plochým vrchem a poloměrem `size`. */
export function hexToWorld(h: Hex, size: number): { x: number; z: number } {
  return { x: size * 1.5 * h.q, z: size * Math.sqrt(3) * (h.r + h.q / 2) };
}
