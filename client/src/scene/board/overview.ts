/**
 * „Celá deska“ (vylepšení 7): kam postavit kameru, aby byly vidět všechny dlaždice.
 * Čistá matematika bez three.js – testuje se v `overview.test.ts`.
 */
import { hexToWorld, parseKey, type HexKey } from "@game/shared";

/** Kruh, do kterého se vejdou všechny dlaždice (střed v rovině x/z + poloměr). */
export function boardBounds(keys: readonly HexKey[], tile: number): { x: number; z: number; r: number } {
  if (!keys.length) return { x: 0, z: 0, r: tile };
  const pts = keys.map((k) => hexToWorld(parseKey(k), tile));
  const xs = pts.map((p) => p.x), zs = pts.map((p) => p.z);
  const x = (Math.min(...xs) + Math.max(...xs)) / 2;
  const z = (Math.min(...zs) + Math.max(...zs)) / 2;
  const r = Math.max(...pts.map((p) => Math.hypot(p.x - x, p.z - z))) + tile; // + poloměr krajní dlaždice
  return { x, z, r };
}

/** Vzdálenost kamery, ze které je koule o poloměru `r` celá v záběru (svislé fov ve stupních). */
export function fitDistance(r: number, fovDeg: number, aspect: number): number {
  const v = (fovDeg * Math.PI) / 360;
  const h = Math.atan(Math.tan(v) * aspect);
  return (r / Math.sin(Math.min(v, h))) * 1.05;
}
