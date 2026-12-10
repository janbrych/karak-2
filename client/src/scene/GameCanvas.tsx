/**
 * Společné 3D plátno hry (krok 5.1): stíny, rozlišení podle zařízení, atmosféra, záře.
 * Používá ho hra, galerie i ukázka dlaždic – nastavení renderu je tak na jednom místě.
 */
import { Suspense, useState, type ReactNode } from "react";
import { Canvas } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import { LOW, ULTRA } from "./quality.ts";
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
  // rozlišení: retina až 2× (mobil 1,5×), ultra převzorkuje (1,5× nad rozlišení displeje, max 3×);
  // když FPS klesá, PerformanceMonitor ho sníží
  const native = window.devicePixelRatio || 1;
  const maxDpr = ULTRA ? Math.min(3, Math.max(2, native * 1.5)) : Math.min(native, LOW ? 1.5 : 2);
  const minDpr = ULTRA ? Math.min(1.5, native) : 1;
  const [dpr, setDpr] = useState(maxDpr);
  return (
    <Canvas
      shadows={LOW ? "basic" : { type: THREE.PCFShadowMap }} // PCF + shadow.radius = měkké okraje (Lights.tsx)
      dpr={dpr}
      camera={{ fov: 45, near: 0.1, far: 200, ...camera }}
      gl={{ antialias: !EFFECTS_ON, powerPreference: "high-performance" }} // s efekty vyhlazuje composer (MSAA)
      onCreated={({ gl }) => {
        // Neutral (Khronos PBR) místo ACES: méně kontrastu a přepalů, barvy zůstanou měkké
        gl.toneMapping = THREE.NeutralToneMapping;
        gl.toneMappingExposure = 1.0;
      }}
    >
      <PerformanceMonitor onDecline={() => setDpr((d) => Math.max(minDpr, d - 0.5))} onIncline={() => setDpr((d) => Math.min(maxDpr, d + 0.25))} />
      <Atmosphere />
      {EFFECTS_ON && <Bloom />}
      {dust && <Dust />}
      <Suspense fallback={null}>{children}</Suspense>
    </Canvas>
  );
}
