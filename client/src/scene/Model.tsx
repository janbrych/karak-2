import { useEffect, useMemo, useRef, useState, type ComponentProps } from "react";
import { useFrame } from "@react-three/fiber";
import { useAnimations, useGLTF } from "@react-three/drei";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import * as THREE from "three";
import { makeDissolvable, type DissolveUniforms } from "./effects/dissolve.ts";
import { SporeBurst } from "./effects/Spores.tsx";

/** Adresa modelu z Blender pipeline (respektuje base path při nasazení na GitHub Pages). */
export const modelUrl = (id: string) => `${import.meta.env.BASE_URL}models/${id}.glb`;

/** Animace z Blenderu (krok 4.7). Smyčky běží pořád, ostatní jednou a zůstanou na posledním snímku. */
export type Clip = "idle" | "walk" | "attack" | "hit" | "death" | "open";
export const LOOPING: ReadonlySet<string> = new Set(["idle", "walk"]);

type Props = {
  id: string;
  /** Klip, který má hrát; jednorázový klip po doběhnutí zavolá `onFinished`. */
  animation?: Clip;
  onFinished?: (clip: Clip) => void;
  /** Rozpad (poražená příšera, krok 4.10): model se rozpadne na kostičky a vybuchne spory. */
  dissolve?: boolean;
  onDissolved?: () => void;
} & Omit<ComponentProps<"group">, "id">;

/**
 * Model z `client/public/models/<id>.glb`. Každé použití dostane vlastní kopii
 * (víc stejných příšer na desce), materiály přepne na ploché stínování a stíny.
 */
export function Model({ id, animation, onFinished, dissolve = false, onDissolved, ...props }: Props) {
  const { scene, animations } = useGLTF(modelUrl(id));
  const group = useRef<THREE.Group>(null);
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
  const { actions, mixer } = useAnimations(animations, group);

  useEffect(() => {
    const action = animation && actions[animation];
    if (!action) return;
    const loop = LOOPING.has(animation);
    action.reset();
    action.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
    action.clampWhenFinished = !loop;
    action.fadeIn(0.15).play();
    const done = (e: { action: THREE.AnimationAction }) => {
      if (e.action === action) onFinished?.(animation);
    };
    mixer.addEventListener("finished", done);
    return () => {
      mixer.removeEventListener("finished", done);
      action.fadeOut(0.15);
    };
  }, [animation, actions, mixer, onFinished]);

  // rozpad: vlastní kopie materiálů s uniformou uDissolve, 1,3 s
  const dis = useRef<DissolveUniforms | null>(null);
  const [burst, setBurst] = useState(false);
  useEffect(() => {
    if (!dissolve) return;
    dis.current = makeDissolvable(copy);
    setBurst(true);
  }, [dissolve, copy]);
  useFrame((_, dt) => {
    const u = dis.current;
    if (!u || u.uDissolve.value >= 1) return;
    u.uDissolve.value = Math.min(1, u.uDissolve.value + Math.min(dt, 0.05) / 1.3); // dlouhý snímek (kompilace shaderu) nepřeskočí efekt
    if (u.uDissolve.value >= 1) {
      copy.visible = false;
      onDissolved?.();
    }
  });

  return (
    <group ref={group} {...props}>
      <primitive object={copy} />
      {burst && <SporeBurst onDone={() => setBurst(false)} />}
    </group>
  );
}
