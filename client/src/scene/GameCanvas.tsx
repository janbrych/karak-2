/**
 * Společné 3D plátno hry (krok 5.1): stíny, rozlišení podle zařízení, atmosféra, záře.
 * Používá ho hra, galerie i ukázka dlaždic – nastavení renderu je tak na jednom místě.
 */
import { Suspense, useState, type ReactNode } from "react";
import { Canvas } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import { LOW } from "./quality.ts";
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
  // rozlišení: retina až 2× (mobil 1,5×); když FPS klesá, PerformanceMonitor ho sníží
  const [dpr, setDpr] = useState(() => Math.min(window.devicePixelRatio || 1, LOW ? 1.5 : 2));
  return (
    <Canvas
      shadows={LOW ? "basic" : "soft"} // měkké okraje stínů (PCF soft)
      dpr={dpr}
      camera={{ fov: 45, near: 0.1, far: 200, ...camera }}
      gl={{ antialias: !EFFECTS_ON, powerPreference: "high-performance" }} // s efekty vyhlazuje composer (MSAA)
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.12;
      }}
    >
      <PerformanceMonitor onDecline={() => setDpr((d) => Math.max(1, d - 0.5))} onIncline={() => setDpr((d) => Math.min(LOW ? 1.5 : 2, window.devicePixelRatio || 1, d + 0.25))} />
      <Atmosphere />
      {EFFECTS_ON && <Bloom />}
      {dust && <Dust />}
      <Suspense fallback={null}>{children}</Suspense>
    </Canvas>
  );
}
