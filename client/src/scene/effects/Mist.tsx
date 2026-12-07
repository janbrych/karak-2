/** Přízemní mlha (krok 4.10): pár průsvitných šestiúhelníků těsně nad podlahou, pomalu se otáčí proti sobě. */
import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

const HEX = new THREE.CircleGeometry(1, 6).rotateX(-Math.PI / 2); // 6 segmentů = šestiúhelník

export function Mist({ color = "#9a5cd6", radius = 2.7, y = 0.5, opacity = 0.075 }: { color?: string; radius?: number; y?: number; opacity?: number }) {
  const layers = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    layers.current?.children.forEach((m, i) => (m.rotation.y += dt * (i % 2 ? -0.06 : 0.04) * (1 + i * 0.3)));
  });
  return (
    <group ref={layers} position={[0, y, 0]}>
      {[0, 1, 2].map((i) => (
        <mesh key={i} geometry={HEX} position={[0, i * 0.12, 0]} scale={radius * (1 - i * 0.18)} rotation={[0, i * 0.5, 0]}>
          <meshBasicMaterial color={color} transparent opacity={opacity * (1 - i * 0.25)} depthWrite={false}
            blending={THREE.AdditiveBlending} fog />
        </mesh>
      ))}
    </group>
  );
}
