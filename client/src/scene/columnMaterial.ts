/**
 * Materiál sloupků dlaždic (vylepšení grafiky). Obyčejný MeshStandardMaterial s malou úpravou shaderu:
 *  - boky sloupků k zemi tmavnou (sloupky „rostou“ ze tmy, ne z šedé roviny),
 *  - horní plocha má u okraje světlejší lem – falešné zkosení hrany, které chytá světlo,
 *  - barvu instance (`setColorAt`) už předem ztmaví zapečené stínění od vyšších sousedů (`columnShade`).
 * Výsledek: deska má hloubku i bez drahých efektů, takže to platí i v nízké kvalitě (mobil).
 */
import * as THREE from "three";

export function makeColumnMaterial(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: "#ffffff", flatShading: true, roughness: 0.9, metalness: 0 });
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying float vColY;\nvarying float vColRad;\nvarying float vColUp;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vColY = position.y;                          // 0 = pata sloupku, 1 = vršek (před škálováním instance)
        vColRad = length(position.xz) / 0.46;        // 0 = střed víčka, 1 = okraj
        vColUp = step(0.5, normal.y);                // 1 = horní plocha`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vColY;\nvarying float vColRad;\nvarying float vColUp;")
      .replace("#include <color_fragment>", `#include <color_fragment>
        float colSide = 1.0 - vColUp;
        diffuseColor.rgb *= mix(1.0, mix(0.28, 0.95, smoothstep(0.0, 0.95, vColY)), colSide);
        diffuseColor.rgb *= 1.0 + vColUp * smoothstep(0.72, 0.97, vColRad) * 0.28;`);
  };
  m.customProgramCacheKey = () => "column-v1";
  return m;
}

/** Sousedé v osových souřadnicích malé hexové mřížky dlaždice. */
const NEIGHBORS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]] as const;

/**
 * Zapečené stínění (ambient occlusion) pro každý sloupek: čím vyšší sousedé, tím tmavší vršek.
 * Vrací násobek jasu 0,62–1 (podlaha u stěny je tmavší, stěny a sloupy zůstanou).
 */
export function columnShade(cols: readonly { q: number; r: number; h: number }[]): number[] {
  const height = new Map(cols.map((c) => [`${c.q},${c.r}`, c.h]));
  return cols.map((c) => {
    let occ = 0;
    for (const [dq, dr] of NEIGHBORS) {
      const nh = height.get(`${c.q + dq},${c.r + dr}`);
      if (nh !== undefined) occ += Math.max(0, Math.min(0.5, nh - c.h));
    }
    return 1 - Math.min(0.38, occ * 0.32);
  });
}
