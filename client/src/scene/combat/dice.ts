/**
 * 3D kostky souboje (krok 5.9) – výpočty bez Reactu, aby šly testovat.
 *
 * Kostka z Blenderu (tools/blender/models/kostka.py) má stěny v glTF osách:
 * +Y = 1, −Y = 6, +X = 2, −X = 5, +Z = 3, −Z = 4 (protilehlé stěny dávají součet 7).
 * Server hodí čísla, klient jen dopočítá natočení, aby nahoře bylo právě to číslo.
 */
import * as THREE from "three";

/** Normála stěny s daným číslem v souřadnicích kostky. */
export const FACE_NORMAL: Record<number, THREE.Vector3> = {
  1: new THREE.Vector3(0, 1, 0), 6: new THREE.Vector3(0, -1, 0),
  2: new THREE.Vector3(1, 0, 0), 5: new THREE.Vector3(-1, 0, 0),
  3: new THREE.Vector3(0, 0, 1), 4: new THREE.Vector3(0, 0, -1),
};

const UP = new THREE.Vector3(0, 1, 0);

/** Natočení, po kterém je stěna `value` nahoře; `yaw` = náhodné pootočení kolem svislé osy. */
export function faceUpQuaternion(value: number, yaw = 0): THREE.Quaternion {
  const n = FACE_NORMAL[value];
  if (!n) throw new Error(`Kostka nemá stěnu ${value}`);
  const face = new THREE.Quaternion().setFromUnitVectors(n, UP);
  if (value === 6) face.setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI); // opačný směr – setFromUnitVectors volí osu sám
  return new THREE.Quaternion().setFromAxisAngle(UP, yaw).multiply(face);
}

export const ROLL_TIME = 1.35; // s – kostka dopadne (souboj odhalí výsledek v COMBAT_REVEAL_DELAY = 1.9 s)

/**
 * Poloha a natočení kostky v čase `t` (s): pád z výšky s odrazy, rotace se zpomaluje do cílového natočení.
 * `spin` = náhodná osa a počet otáček, aby každý hod vypadal jinak.
 */
export function dicePose(t: number, final: THREE.Quaternion, spin: { axis: THREE.Vector3; turns: number }, height = 2.6) {
  const k = Math.min(1, Math.max(0, t / ROLL_TIME));
  // výška: pád (k < 0.45), pak dva menší odrazy
  let y: number;
  if (k < 0.45) y = height * (1 - (k / 0.45) ** 2);
  else if (k < 0.75) { const u = (k - 0.45) / 0.3; y = height * 0.22 * 4 * u * (1 - u); }
  else if (k < 0.92) { const u = (k - 0.75) / 0.17; y = height * 0.06 * 4 * u * (1 - u); }
  else y = 0;
  const rest = (1 - k) ** 2.2; // zbývající rotace
  const q = new THREE.Quaternion().setFromAxisAngle(spin.axis, rest * spin.turns * Math.PI * 2).multiply(final);
  return { y, q, done: k >= 1 };
}

/** Která stěna je nahoře při daném natočení (pro test i ladění). */
export function topFace(q: THREE.Quaternion): number {
  let best = 1, bestDot = -2;
  for (const [v, n] of Object.entries(FACE_NORMAL)) {
    const d = n.clone().applyQuaternion(q).dot(UP);
    if (d > bestDot) { bestDot = d; best = Number(v); }
  }
  return best;
}
