import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { dicePose, faceUpQuaternion, ROLL_TIME, topFace } from "./dice.ts";

describe("3D kostky souboje", () => {
  it("každé číslo 1–6 skončí nahoře, i s náhodným pootočením", () => {
    for (let v = 1; v <= 6; v++) for (const yaw of [0, 1.1, -2.7]) expect(topFace(faceUpQuaternion(v, yaw))).toBe(v);
  });

  it("hod končí přesně v cílovém natočení na zemi", () => {
    const final = faceUpQuaternion(4, 0.5);
    const spin = { axis: new THREE.Vector3(1, 0.3, 0.2).normalize(), turns: 3 };
    const end = dicePose(ROLL_TIME, final, spin);
    expect(end.done).toBe(true);
    expect(end.y).toBe(0);
    expect(end.q.angleTo(final)).toBeLessThan(1e-6);
    expect(topFace(end.q)).toBe(4);
    const start = dicePose(0, final, spin);
    expect(start.y).toBeGreaterThan(2);
    expect(start.done).toBe(false);
  });

  it("neexistující stěna je chyba", () => {
    expect(() => faceUpQuaternion(7)).toThrow();
  });
});
