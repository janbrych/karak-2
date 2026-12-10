import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { palette } from "./style.ts";
import { LOW, ULTRA } from "./quality.ts";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

/**
 * Světlo a atmosféra podle stylu: šero, zelená mlha, teplé „slunce“ shora se stíny.
 *
 * Vylepšení grafiky: slunce (a jeho stínová kamera) jde za tím, kam se kamera dívá – dřív měla stíny
 * jen oblast kolem počátku a zbytek desky byl plochý. K tomu studené protisvětlo zezadu (obrysy figurek
 * a hran sloupků) a slabší hemisféra, ať mají stěny kontrast.
 */
const SHADOW_HALF = 13; // m – polovina šířky oblasti se stíny kolem místa, kam se kamera dívá

export function Atmosphere() {
  const L = palette.light;
  const sun = useRef<THREE.DirectionalLight>(null);
  const rim = useRef<THREE.DirectionalLight>(null);
  const controls = useThree((s) => s.controls) as unknown as { target?: THREE.Vector3 } | null;
  const v = useMemo(() => ({
    offset: new THREE.Vector3(...(L.sunPosition as [number, number, number])),
    rimOffset: new THREE.Vector3(-7, 6, -9),
    focus: new THREE.Vector3(),
  }), [L.sunPosition]);

  useFrame(() => {
    const s = sun.current;
    if (!s) return;
    const f = v.focus;
    if (controls?.target) f.copy(controls.target); else f.set(0, 0, 0);
    // přichytit na texely stínové mapy – jinak hrany stínů při pohybu kamery „plavou“
    const step = (SHADOW_HALF * 2) / s.shadow.mapSize.x;
    f.set(Math.round(f.x / step) * step, 0, Math.round(f.z / step) * step);
    s.position.copy(f).add(v.offset);
    s.target.position.copy(f);
    s.target.updateMatrixWorld();
    if (rim.current) {
      rim.current.position.copy(f).add(v.rimOffset);
      rim.current.target.position.copy(f);
      rim.current.target.updateMatrixWorld();
    }
  });

  return (
    <>
      <color attach="background" args={[palette.background]} />
      <fog attach="fog" args={[palette.fog.color, palette.fog.near, palette.fog.far]} />
      <hemisphereLight args={[L.sky, L.ground, L.hemisphere]} />
      <directionalLight ref={sun} intensity={L.sunIntensity} color={L.sun}
        castShadow shadow-mapSize={LOW ? [1024, 1024] : ULTRA ? [4096, 4096] : [2048, 2048]}
        shadow-camera-left={-SHADOW_HALF} shadow-camera-right={SHADOW_HALF}
        shadow-camera-top={SHADOW_HALF} shadow-camera-bottom={-SHADOW_HALF}
        shadow-camera-near={1} shadow-camera-far={45}
        shadow-bias={-0.0004} shadow-normalBias={0.02}
        shadow-radius={LOW ? 1 : ULTRA ? 5 : 3.5} shadow-blurSamples={ULTRA ? 16 : 10} />
      {!LOW && <Reflections />}
      {/* protisvětlo: studené, bez stínů – obrysy proti tmavému pozadí */}
      <directionalLight ref={rim} intensity={L.rimIntensity} color={L.rim} />
    </>
  );
}

/**
 * Odlesky z prostředí: slabá „místnost“ (RoomEnvironment, generuje se v prohlížeči, nic se nestahuje)
 * jako mapa okolí – kov, krystaly a vlhké kameny dostanou jemné odlesky a stíny nejsou úplně černé.
 * Intenzita je malá, ať chrám zůstane tmavý.
 */
function Reflections() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;
    scene.environmentIntensity = ULTRA ? 0.32 : 0.22;
    return () => { scene.environment = null; env.dispose(); pmrem.dispose(); };
  }, [gl, scene]);
  return null;
}
