/** Předmět na zemi: uzel `item_<id>` z items.glb (krok 4.6), klíč je samostatný model. Pomalu se točí a vznáší. */
import { useMemo, useRef, type ComponentProps } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import type { ItemId } from "@game/shared";
import { Model, modelUrl } from "./Model.tsx";

export function ItemModel({ id, ...group }: { id: ItemId } & Omit<ComponentProps<"group">, "id">) {
  const spin = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!spin.current) return;
    spin.current.rotation.y = clock.elapsedTime * 0.6;
    spin.current.position.y = Math.sin(clock.elapsedTime * 1.6) * 0.03;
  });
  return (
    <group {...group}>
      <group ref={spin}>{id === "key" ? <Model id="klic" scale={0.8} /> : <ItemNode id={id} />}</group>
    </group>
  );
}

function ItemNode({ id }: { id: string }) {
  const { scene } = useGLTF(modelUrl("items"));
  const node = useMemo(() => {
    const src = scene.getObjectByName(`item_${id}`);
    if (!src) return null;
    const c = src.clone(true);
    c.position.set(0, 0, 0);
    c.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.castShadow = true;
        (o.material as THREE.MeshStandardMaterial).flatShading = true;
      }
    });
    return c;
  }, [scene, id]);
  return node ? <primitive object={node} /> : null;
}
