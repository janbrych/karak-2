import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

/**
 * Testovací dlaždice: velký šestiúhelník poskládaný z malých hexagonových sloupků.
 * Ukázka low-poly stylu – flat shading, žádné kulaté tvary. Skutečné dlaždice přijdou v kroku 4.8.
 */
const RADIUS = 3;          // poloměr dlaždice v malých hexech
const HEX = 0.5;           // poloměr malého hexu
const COLORS = ["#5d6b4a", "#66744f", "#53603f", "#707c57"];

export function HexPlatform({ spin = true }: { spin?: boolean }) {
  const group = useRef<THREE.Group>(null);

  // Rozložení "špička ve směru Z" – sedí na CylinderGeometry(…, 6), jejíž vrchol míří do +Z.
  const columns = useMemo(() => {
    const out: { x: number; z: number; h: number; color: string }[] = [];
    const w = Math.sqrt(3) * HEX;
    for (let q = -RADIUS; q <= RADIUS; q++) {
      for (let r = Math.max(-RADIUS, -q - RADIUS); r <= Math.min(RADIUS, -q + RADIUS); r++) {
        const x = w * (q + r / 2);
        const z = 1.5 * HEX * r;
        const ring = Math.max(Math.abs(q), Math.abs(r), Math.abs(-q - r));
        const h = 0.4 + pseudo(q, r) * 0.18 + (ring === RADIUS ? 0.35 : 0);
        out.push({ x, z, h, color: COLORS[Math.floor(pseudo(r, q) * COLORS.length)] });
      }
    }
    return out;
  }, []);

  const geometry = useMemo(() => new THREE.CylinderGeometry(HEX * 0.96, HEX * 0.96, 1, 6), []);

  useFrame((_, dt) => {
    if (spin && group.current) group.current.rotation.y += dt * 0.15;
  });

  return (
    <group ref={group}>
      {columns.map((c, i) => (
        <mesh key={i} geometry={geometry} position={[c.x, c.h / 2, c.z]} scale={[1, c.h, 1]} castShadow receiveShadow>
          <meshStandardMaterial color={c.color} flatShading roughness={0.9} />
        </mesh>
      ))}
      {spin && (
        <mesh position={[0, 1.1, 0]} castShadow>
          <coneGeometry args={[0.35, 0.9, 6]} />
          <meshStandardMaterial color="#e07a3a" flatShading emissive="#e07a3a" emissiveIntensity={0.25} />
        </mesh>
      )}
    </group>
  );
}

/** Deterministický pseudonáhodný šum 0..1 podle souřadnic. */
function pseudo(a: number, b: number) {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
