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
  /** Souboj: kamera se přiblíží k ohnisku (krok 5.9) a pak se vrátí na původní vzdálenost. */
  closeUp?: boolean;
  /** Konec hry: kamera pomalu krouží kolem desky. */
  spin?: boolean;
};

const CLOSE_DIST = 8.5;

export function CameraRig({ focus, follow, onPanned, leftInset = 0, closeUp = false, spin = false }: Props) {
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null);
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;

  const placed = useRef(false);
  const dragStart = useRef<THREE.Vector3 | null>(null);

  // první záběr: rovnou nad ohniskem, bez dlouhého přeletu
  useEffect(() => {
    if (placed.current || !focus || !controls.current) return;
    placed.current = true;
    controls.current.target.copy(focus);
    // telefon na výšku vidí do stran málo → kamera dál (krok 5.12)
    const aspect = camera.aspect || 1;
    const away = aspect < 1 ? Math.min(1.8, 1 / Math.sqrt(aspect)) : 1;
    camera.position.copy(focus).addScaledVector(CAMERA_OFFSET, away);
    controls.current.update();
  }, [focus, camera]);

  const savedDist = useRef<number | null>(null);
  useFrame((_, dt) => {
    const c = controls.current;
    if (!c) return;
    // přiblížení při souboji: plynule ke CLOSE_DIST, po souboji zpět
    const dist = camera.position.distanceTo(c.target);
    const want = closeUp ? CLOSE_DIST : savedDist.current;
    if (closeUp && savedDist.current === null) savedDist.current = Math.max(dist, CLOSE_DIST);
    if (want !== null && Math.abs(dist - want) > 0.02) {
      const next = dist + (want - dist) * (1 - Math.exp(-Math.min(dt, 0.1) * 4));
      camera.position.sub(c.target).setLength(next).add(c.target);
      c.update();
    } else if (!closeUp) savedDist.current = null;
    if (!focus || !follow) return;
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
    <OrbitControls ref={controls} makeDefault autoRotate={spin} autoRotateSpeed={0.5} enableDamping dampingFactor={0.12}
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
