/**
 * Vizuální styl hry (krok 4.1) – barvy, světlo, rozměry a materiály.
 * Hodnoty jsou v `palette.json`, který čtou i Blender skripty (tools/blender).
 *
 * Pravidla stylu:
 *  - low-poly, ploché stěny (flatShading), ostré hrany – nic není plně kulaté,
 *  - svět je poskládaný z šestibokých sloupků (dlaždice) a šestibokých podstavců (figurky),
 *  - šero se zelenou mlhou; barvu a světlo dávají houby, svatyně a magie (emissive).
 */
import * as THREE from "three";
import { hexToWorld, parseKey, type HexKey } from "@game/shared";
import palette from "./palette.json";

export { palette };
export const SIZE = palette.size;

/** Střed velké dlaždice ve scéně (dlaždice mají mezi sebou malou mezeru). */
export function tileCenter(key: HexKey): THREE.Vector3 {
  const { x, z } = hexToWorld(parseKey(key), SIZE.tile);
  return new THREE.Vector3(x, 0, z);
}

/** Malé sloupky jedné dlaždice: šestiúhelník o poloměru `tileRings` (37 sloupků). */
export type Cell = { q: number; r: number; x: number; z: number; ring: number };

export const TILE_CELLS: Cell[] = (() => {
  const R = SIZE.tileRings;
  const w = Math.sqrt(3) * SIZE.hex;
  const out: Cell[] = [];
  for (let q = -R; q <= R; q++) {
    for (let r = Math.max(-R, -q - R); r <= Math.min(R, -q + R); r++) {
      // malé hexy mají špičku ve směru Z → velká dlaždice má plochý vrch (sedí na herní mřížku)
      out.push({ q, r, x: w * (q + r / 2), z: 1.5 * SIZE.hex * r, ring: Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)) });
    }
  }
  return out;
})();

/** Deterministický šum 0..1 – stejná dlaždice vypadá vždy stejně. */
export function noise(a: number, b: number, c = 0): number {
  const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return s - Math.floor(s);
}

const materials = new Map<string, THREE.MeshStandardMaterial>();

/** Sdílený materiál (jeden na barvu) – flat shading, matný. */
export function flatMaterial(color: string, opts: { emissive?: string; emissiveIntensity?: number; roughness?: number } = {}) {
  const key = `${color}|${opts.emissive ?? ""}|${opts.emissiveIntensity ?? 0}|${opts.roughness ?? 0.88}`;
  let m = materials.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      color, flatShading: true, roughness: opts.roughness ?? 0.88, metalness: 0,
      emissive: opts.emissive ?? "#000000", emissiveIntensity: opts.emissiveIntensity ?? 0,
    });
    materials.set(key, m);
  }
  return m;
}

/** Šestiboký sloupek výšky 1 se základnou v y=0 (škáluje se v ose Y). */
export const COLUMN_GEOMETRY = (() => {
  const g = new THREE.CylinderGeometry(SIZE.hex - SIZE.hexGap, SIZE.hex - SIZE.hexGap, 1, 6);
  g.translate(0, 0.5, 0);
  return g;
})();
