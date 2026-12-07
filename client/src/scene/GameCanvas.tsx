/**
 * Společné 3D plátno hry (krok 5.1): stíny, rozlišení podle zařízení, atmosféra, záře.
 * Používá ho hra, galerie i ukázka dlaždic – nastavení renderu je tak na jednom místě.
 */
import { Suspense, type ReactNode } from "react";
import { Canvas } from "@react-three/fiber";
import * as THREE from "three";
import { Atmosphere } from "./Lights.tsx";
import { Bloom, EFFECTS_ON } from "./effects/Bloom.tsx";
import { Dust } from "./effects/Spores.tsx";

type Props = {
  children: ReactNode;
  camera?: { position: [number, number, number]; fov?: number };
  /** Prach ve vzduchu (na velkých scénách). */
  dust?: boolean;
};

export function GameCanvas({ children, camera = { position: [6, 7, 9], fov: 45 }, dust = false }: Props) {
  return (
    <Canvas
      shadows
      dpr={[1, 2]} // retina až 2×, víc by zbytečně zatížilo grafiku
      camera={{ fov: 45, near: 0.1, far: 120, ...camera }}
      gl={{ antialias: !EFFECTS_ON, powerPreference: "high-performance" }} // s efekty vyhlazuje composer (MSAA)
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.shadowMap.type = THREE.PCFSoftShadowMap;
      }}
    >
      <Atmosphere />
      {EFFECTS_ON && <Bloom />}
      {dust && <Dust />}
      <Suspense fallback={null}>{children}</Suspense>
    </Canvas>
  );
}
