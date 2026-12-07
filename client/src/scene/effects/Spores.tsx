/**
 * Částice spor (krok 4.10). Šestiboké „vločky“ (nic kulatého), aditivní záře.
 *  - <Spores>: stoupají nad zamořenou dlaždicí, smyčka,
 *  - <Dust>: řídký prach ve vzduchu nad celou deskou,
 *  - <SporeBurst>: jednorázový výbuch (rozpad příšery, spálení spor).
 */
import { useMemo, useRef, type ComponentProps } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { palette } from "../style.ts";
import { PARTICLES } from "../quality.ts";

/** Textura šestiúhelníku pro body částic. */
export const HEX_SPRITE = (() => {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  g.fillStyle = "#ffffff";
  g.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 3) * i + Math.PI / 6;
    g.lineTo(32 + 28 * Math.cos(a), 32 + 28 * Math.sin(a));
  }
  g.closePath();
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
})();

function rand(seed: number) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

type SporesProps = {
  count?: number; radius?: number; height?: number; color?: string; size?: number;
  speed?: number; opacity?: number; seed?: number; base?: number;
} & Omit<ComponentProps<"group">, "children">;

/** Stoupající spory ve válci o poloměru `radius`, od výšky `base` do `base + height`. */
export function Spores({ count: wanted = 36, radius = 2.4, height = 2.4, color = palette.spore.particles, size = 0.1,
  speed = 0.32, opacity = 0.9, seed = 1, base = 0.4, ...group }: SporesProps) {
  const count = Math.max(4, Math.round(wanted * PARTICLES)); // na mobilu méně částic
  const { positions, phase } = useMemo(() => {
    const r = rand(seed);
    const positions = new Float32Array(count * 3);
    const phase = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * radius;
      positions.set([Math.cos(a) * d, base + r() * height, Math.sin(a) * d], i * 3);
      phase[i] = r() * 10;
    }
    return { positions, phase };
  }, [count, radius, height, seed, base]);
  const geo = useRef<THREE.BufferGeometry>(null);

  useFrame(({ clock }, dt) => {
    const attr = geo.current?.getAttribute("position") as THREE.BufferAttribute | undefined;
    if (!attr) return;
    const t = clock.elapsedTime;
    for (let i = 0; i < count; i++) {
      let y = positions[i * 3 + 1] + speed * dt * (0.6 + (phase[i] % 1));
      if (y > base + height) y = base;
      positions[i * 3 + 1] = y;
      positions[i * 3] += Math.sin(t * 0.8 + phase[i]) * 0.12 * dt;
      positions[i * 3 + 2] += Math.cos(t * 0.7 + phase[i]) * 0.12 * dt;
    }
    attr.needsUpdate = true;
  });

  return (
    <group {...group}>
      <points frustumCulled={false}>
        <bufferGeometry ref={geo}>
          <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        </bufferGeometry>
        <pointsMaterial map={HEX_SPRITE} color={color} size={size} sizeAttenuation transparent opacity={opacity}
          depthWrite={false} blending={THREE.AdditiveBlending} alphaTest={0.01} />
      </points>
    </group>
  );
}

/** Řídký prach / pyl ve vzduchu nad deskou – dodá hloubku a pocit vlhkého chrámu. */
export function Dust({ radius = 16 }: { radius?: number }) {
  return <Spores count={160} radius={radius} height={4.5} base={0.3} color="#d6e6b0" size={0.06} speed={0.08} opacity={0.35} seed={99} />;
}

/** Jednorázový výbuch spor (1,6 s): částice letí do stran a nahoru a zhasnou. */
export function SporeBurst({ count = 40, color = palette.spore.particles, seed = 7, onDone, ...group }:
  { count?: number; color?: string; seed?: number; onDone?: () => void } & Omit<ComponentProps<"group">, "children">) {
  const DURATION = 1.6;
  const { positions, velocity } = useMemo(() => {
    const r = rand(seed);
    const positions = new Float32Array(count * 3);
    const velocity = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const a = r() * Math.PI * 2, up = 0.6 + r() * 1.6, out = 0.4 + r() * 1.2;
      positions.set([0, 0.3 + r() * 0.9, 0], i * 3);
      velocity.set([Math.cos(a) * out, up, Math.sin(a) * out], i * 3);
    }
    return { positions, velocity };
  }, [count, seed]);
  const geo = useRef<THREE.BufferGeometry>(null);
  const mat = useRef<THREE.PointsMaterial>(null);
  const age = useRef(0);
  const done = useRef(false);

  useFrame((_, dt) => {
    if (done.current) return;
    dt = Math.min(dt, 0.05);
    age.current += dt;
    const k = Math.max(0, 1 - age.current / DURATION);
    for (let i = 0; i < count * 3; i++) {
      positions[i] += velocity[i] * dt * k;
      if (i % 3 === 1) velocity[i] -= 0.4 * dt; // lehce zpomalí stoupání
    }
    (geo.current!.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
    mat.current!.opacity = k;
    if (k === 0) {
      done.current = true;
      onDone?.();
    }
  });

  return (
    <group {...group}>
      <points frustumCulled={false}>
        <bufferGeometry ref={geo}>
          <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        </bufferGeometry>
        <pointsMaterial ref={mat} map={HEX_SPRITE} color={color} size={0.08} sizeAttenuation transparent
          depthWrite={false} blending={THREE.AdditiveBlending} />
      </points>
    </group>
  );
}
