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
import { palette } from "./style.ts";
import { useUiPrefs } from "../prefs.ts";
import { cameraShake } from "./combat/CombatFx.tsx";
import { shakeAmount } from "./combat/choreo.ts";

export const CAMERA_OFFSET = new THREE.Vector3(0, 12, 10.5); // výchozí pohled šikmo shora od jihu

type Props = {
  focus: THREE.Vector3 | null; follow: boolean; onPanned?: () => void;
  /** Kolik px vlevo zabírá panel – střed obrazu se posune doprava, aby ohnisko nebylo pod panelem. */
  leftInset?: number;
  /** Souboj: kamera se přiblíží k ohnisku (krok 5.9) a pak se vrátí na původní vzdálenost. */
  closeUp?: boolean;
  /** Konec hry: kamera pomalu krouží kolem desky. */
  spin?: boolean;
  /** „Celá deska“ (vylepšení 7): při každé změně `n` kamera přeletí nad střed desky do vzdálenosti `dist`. */
  overview?: { n: number; center: THREE.Vector3; dist: number };
};

const CLOSE_DIST = 8.5;
const DEFAULT_DIST = CAMERA_OFFSET.length();

export function CameraRig({ focus, follow, onPanned, leftInset = 0, closeUp: wantCloseUp = false, spin = false, overview }: Props) {
  const { calm } = useUiPrefs(); // méně animací (vylepšení 10): bez přiblížení a kroužení, kamera přeskočí
  const closeUp = wantCloseUp && !calm;
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null);
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const scene = useThree((s) => s.scene);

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

  const savedDist = useRef<number | null>(null); // vzdálenost před přiblížením souboje
  const back = useRef<number | null>(null); // vzdálenost před „Celou deskou“ – vrátí se při sledování

  // přelet na celou desku: cíl a poloha kamery, ke kterým se plynule dojede
  const flight = useRef<{ target: THREE.Vector3; pos: THREE.Vector3 } | null>(null);
  useEffect(() => {
    const c = controls.current;
    if (!overview?.n || !c) return;
    const dir = camera.position.clone().sub(c.target).normalize(); // úhel, který si hráč nastavil, zůstane
    back.current ??= camera.position.distanceTo(c.target);
    flight.current = { target: overview.center.clone(), pos: overview.center.clone().addScaledVector(dir, overview.dist) };
    savedDist.current = null;
  }, [overview?.n]); // eslint-disable-line react-hooks/exhaustive-deps

  useFrame((_, dt) => {
    const c = controls.current;
    if (!c) return;
    // mlha se odsouvá s kamerou – z dálky (celá deska) by jinak byla deska celá v mlze
    const fog = scene.fog as THREE.Fog | null;
    if (fog) {
      const extra = Math.max(0, camera.position.distanceTo(c.target) - DEFAULT_DIST);
      fog.near = palette.fog.near + extra;
      fog.far = palette.fog.far + extra * 1.3;
    }
    const ease = calm ? 1 : 1 - Math.exp(-Math.min(dt, 0.1) * 4);
    if (follow || closeUp) flight.current = null;
    if (flight.current) {
      c.target.lerp(flight.current.target, ease);
      camera.position.lerp(flight.current.pos, ease);
      c.update();
      if (camera.position.distanceTo(flight.current.pos) < 0.05) flight.current = null;
      return;
    }
    // přiblížení při souboji: plynule ke CLOSE_DIST, po souboji zpět; po celé desce zpět, když se zase sleduje
    const dist = camera.position.distanceTo(c.target);
    if (closeUp && savedDist.current === null) savedDist.current = Math.max(dist, CLOSE_DIST);
    const want = closeUp ? CLOSE_DIST : savedDist.current ?? (follow ? back.current : null);
    if (want !== null && Math.abs(dist - want) > 0.02) {
      camera.position.sub(c.target).setLength(dist + (want - dist) * ease).add(c.target);
      c.update();
    } else if (!closeUp) {
      savedDist.current = null;
      if (follow) back.current = null;
    }
    if (!focus || !follow) return;
    const delta = focus.clone().sub(c.target);
    if (delta.lengthSq() < 1e-5) return;
    if (!calm) delta.multiplyScalar(1 - Math.exp(-Math.min(dt, 0.1) * 3)); // plynulý dojezd
    c.target.add(delta);
    camera.position.add(delta);
    c.update();
  });

  // otřes kamery při zásahu v souboji: posun se přidá až po všech výpočtech kamery a na začátku
  // dalšího snímku se zase odečte – OrbitControls si ho tak „nezapamatují“
  const shakeOff = useRef(new THREE.Vector3());
  useFrame(() => { camera.position.sub(shakeOff.current); shakeOff.current.set(0, 0, 0); }, -2);
  useFrame(() => {
    const a = calm ? 0 : shakeAmount(performance.now() / 1000 - cameraShake.at, cameraShake.strength);
    if (a <= 0) return;
    shakeOff.current.set((Math.random() - 0.5) * 2 * a, (Math.random() - 0.5) * a, (Math.random() - 0.5) * 2 * a);
    camera.position.add(shakeOff.current);
  });

  return (
    <>
    <ViewShift px={leftInset / 2} />
    <OrbitControls ref={controls} makeDefault autoRotate={spin && !calm} autoRotateSpeed={0.5} enableDamping={!calm} dampingFactor={0.12}
      minDistance={4.5} maxDistance={Math.max(28, (overview?.dist ?? 0) + 2)} minPolarAngle={0.25} maxPolarAngle={1.2}
      screenSpacePanning={false} panSpeed={0.8}
      onStart={() => { flight.current = null; back.current = null; dragStart.current = controls.current?.target.clone() ?? null; }}
      onEnd={() => {
        const c = controls.current;
        if (c && dragStart.current && c.target.distanceTo(dragStart.current) > 0.4) onPanned?.();
        dragStart.current = null;
      }} />
    </>
  );
}
