/**
 * Dvě 3D kostky, které spadnou vedle souboje a dopadnou na čísla od serveru (krok 5.9).
 * Kostka je model z Blenderu; uzel `die` se vystředí, aby se točil kolem svého středu.
 */
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { modelUrl } from "../Model.tsx";
import { dicePose, faceUpQuaternion, ROLL_TIME } from "./dice.ts";

useGLTF.preload(modelUrl("kostka")); // ať první hod nečeká na stažení

export type Roll = { n: number; dice: [number, number]; at: THREE.Vector3 };

const SCALE = 2.3; // kostka z Blenderu má hranu 0,3 m – na desce by byla skoro neviditelná
const HOLD = 2.6; // s – jak dlouho kostky leží, než zmizí

function useDieMesh() {
  const { scene } = useGLTF(modelUrl("kostka"));
  return useMemo(() => {
    const src = scene.getObjectByName("die") ?? scene;
    const die = src.clone(true);
    die.position.set(0, 0, 0);
    die.rotation.set(0, 0, 0);
    die.updateMatrixWorld(true);
    const center = new THREE.Box3().setFromObject(die).getCenter(new THREE.Vector3());
    die.position.copy(center).multiplyScalar(-1);
    die.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
    return die;
  }, [scene]);
}

function Die({ value, offset, seed, start }: { value: number; offset: THREE.Vector3; seed: number; start: number }) {
  const mesh = useDieMesh();
  const g = useRef<THREE.Group>(null);
  const t0 = useRef<number | null>(null);
  const plan = useMemo(() => {
    const rnd = (k: number) => { const x = Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
    return {
      final: faceUpQuaternion(value, rnd(1) * Math.PI * 2),
      spin: { axis: new THREE.Vector3(rnd(2) - 0.5, rnd(3) * 0.4, rnd(4) - 0.5).normalize(), turns: 2 + rnd(5) * 2 },
      drift: new THREE.Vector3(rnd(6) - 0.5, 0, rnd(7) - 0.5).multiplyScalar(0.9),
    };
  }, [value, seed]);
  const half = 0.15 * SCALE + 0.02;

  useFrame(({ clock }) => {
    if (!g.current) return;
    t0.current ??= clock.elapsedTime + start;
    const t = clock.elapsedTime - t0.current;
    if (t < 0) { g.current.visible = false; return; }
    g.current.visible = true;
    const p = dicePose(t, plan.final, plan.spin);
    const k = Math.min(1, t / ROLL_TIME);
    // kostka se kutálí od místa hodu k cíli
    g.current.position.copy(offset).addScaledVector(plan.drift, 1 - k).setY(half + p.y);
    g.current.quaternion.copy(p.q);
    const fade = t - ROLL_TIME - HOLD;
    g.current.scale.setScalar(SCALE * (fade > 0 ? Math.max(0, 1 - fade * 3) : 1));
  });

  return <group ref={g} visible={false}><primitive object={mesh} /></group>;
}

export function CombatDice({ roll, floorY }: { roll: Roll; floorY: number }) {
  // kostky padají kousek před příšeru (ke kameře), vedle sebe
  const base = roll.at.clone().setY(floorY).add(new THREE.Vector3(0, 0, 1.2));
  return (
    <group>
      <Die value={roll.dice[0]} offset={base.clone().add(new THREE.Vector3(-0.45, 0, 0))} seed={roll.n * 2 + 1} start={0} />
      <Die value={roll.dice[1]} offset={base.clone().add(new THREE.Vector3(0.45, 0, 0.15))} seed={roll.n * 2 + 2} start={0.08} />
    </group>
  );
}
