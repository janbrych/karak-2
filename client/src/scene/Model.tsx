import { useMemo, type ComponentProps } from "react";
import { useGLTF } from "@react-three/drei";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import * as THREE from "three";

/** Adresa modelu z Blender pipeline (respektuje base path při nasazení na GitHub Pages). */
export const modelUrl = (id: string) => `${import.meta.env.BASE_URL}models/${id}.glb`;

/**
 * Model z `client/public/models/<id>.glb`. Každé použití dostane vlastní kopii
 * (víc stejných příšer na desce), materiály přepne na ploché stínování a stíny.
 */
export function Model({ id, ...props }: { id: string } & Omit<ComponentProps<"group">, "id">) {
  const { scene } = useGLTF(modelUrl(id));
  const copy = useMemo(() => {
    const c = clone(scene);
    c.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.castShadow = true;
        o.receiveShadow = true;
        const m = o.material as THREE.MeshStandardMaterial;
        m.flatShading = true;
        m.needsUpdate = true;
      }
    });
    return c;
  }, [scene]);
  return <primitive object={copy} {...props} />;
}
