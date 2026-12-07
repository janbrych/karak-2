/**
 * Kostka z Blenderu × natočení v kódu: po `faceUpQuaternion(v)` musí být na horní stěně přesně v teček.
 * Čte skutečný model client/public/models/kostka.glb (tečky jsou v něm samostatný materiál).
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { faceUpQuaternion } from "../client/src/scene/combat/dice.ts";

function pipPositions(): THREE.Vector3[] {
  const glb = readFileSync(new URL("../client/public/models/kostka.glb", import.meta.url));
  const jsonLen = glb.readUInt32LE(12);
  const gltf = JSON.parse(glb.subarray(20, 20 + jsonLen).toString());
  const bin = glb.subarray(20 + jsonLen + 8);
  const pipMat = gltf.materials.findIndex((m: { name: string }) => m.name === "c4a2f5a");
  const prim = gltf.meshes[0].primitives.find((p: { material: number }) => p.material === pipMat);
  const acc = gltf.accessors[prim.attributes.POSITION];
  const view = gltf.bufferViews[acc.bufferView];
  const f = new Float32Array(bin.buffer, bin.byteOffset + (view.byteOffset ?? 0) + (acc.byteOffset ?? 0), acc.count * 3);
  const out: THREE.Vector3[] = [];
  for (let i = 0; i < acc.count; i++) out.push(new THREE.Vector3(f[i * 3], f[i * 3 + 1], f[i * 3 + 2]));
  // střed kostky = střed obalu teček
  const c = new THREE.Box3().setFromPoints(out).getCenter(new THREE.Vector3());
  return out.map((p) => p.sub(c));
}

describe("model kostky odpovídá natočení v kódu", () => {
  const pips = pipPositions();
  // tečky jsou stejné šestiboké hranolky → počet vrcholů nahoře / vrcholů na tečku = počet teček (celkem 1+…+6 = 21)
  const perPip = pips.length / 21;
  it("všechny tečky mají stejný počet vrcholů", () => expect(Number.isInteger(perPip)).toBe(true));
  it.each([1, 2, 3, 4, 5, 6])("nahoře je %i", (v) => {
    const q = faceUpQuaternion(v, 0.7);
    const top = pips.map((p) => p.clone().applyQuaternion(q)).filter((p) => p.y > 0.12); // boční tečky sahají max. do 0,103
    expect(top.length / perPip).toBe(v);
  });
});
