/**
 * Kamera ve hře (krok 5.2): otáčení a zoom myší / prsty (OrbitControls), plynulé sledování.
 *
 * Sledování posouvá cíl i kameru o stejný kus – úhel a přiblížení, které si hráč nastavil, zůstanou.
 * Když hráč sám posune pohled (pan), sledování se vypne (`onPanned`) a zapne se zase na dalším tahu.
 */
import { useEffect, useRef, type ComponentRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { ViewShift } from "./ViewShift.tsx";

export const CAMERA_OFFSET = new THREE.Vector3(0, 12, 10.5); // výchozí pohled šikmo shora od jihu

type Props = {
  focus: THREE.Vector3 | null; follow: boolean; onPanned?: () => void;
  /** Kolik px vlevo zabírá panel – střed obrazu se posune doprava, aby ohnisko nebylo pod panelem. */
  leftInset?: number;
};

export function CameraRig({ focus, follow, onPanned, leftInset = 0 }: Props) {
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null);
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;

  const placed = useRef(false);
  const dragStart = useRef<THREE.Vector3 | null>(null);

  // první záběr: rovnou nad ohniskem, bez dlouhého přeletu
  useEffect(() => {
    if (placed.current || !focus || !controls.current) return;
    placed.current = true;
    controls.current.target.copy(focus);
    camera.position.copy(focus).add(CAMERA_OFFSET);
    controls.current.update();
  }, [focus, camera]);

  useFrame((_, dt) => {
    const c = controls.current;
    if (!c || !focus || !follow) return;
    const delta = focus.clone().sub(c.target);
    if (delta.lengthSq() < 1e-5) return;
    delta.multiplyScalar(1 - Math.exp(-Math.min(dt, 0.1) * 3)); // plynulý dojezd
    c.target.add(delta);
    camera.position.add(delta);
    c.update();
  });

  return (
    <>
    <ViewShift px={leftInset / 2} />
    <OrbitControls ref={controls} makeDefault enableDamping dampingFactor={0.12}
      minDistance={4.5} maxDistance={28} minPolarAngle={0.25} maxPolarAngle={1.2}
      screenSpacePanning={false} panSpeed={0.8}
      onStart={() => { dragStart.current = controls.current?.target.clone() ?? null; }}
      onEnd={() => {
        const c = controls.current;
        if (c && dragStart.current && c.target.distanceTo(dragStart.current) > 0.4) onPanned?.();
        dragStart.current = null;
      }} />
    </>
  );
}
