/**
 * Dlaždice ve scéně (krok 4.8): sloupky z `tileColumns` jako jeden InstancedMesh (1 draw call na dlaždici),
 * svítící deska uprostřed (svatyně, průchod, srdce…), houby při zamoření a rekvizita podle typu.
 */
import { Suspense, useLayoutEffect, useMemo, useRef, type ComponentProps } from "react";
import * as THREE from "three";
import { edgesOf, type EdgeMask, type TileDefId } from "@game/shared";
import { COLUMN_GEOMETRY, flatMaterial, noise, palette } from "./style.ts";
import { edgeDir, FLOOR_Y, tilePalette, tileColumns } from "./tileLayout.ts";
import { Model } from "./Model.tsx";

export type TileProps = {
  def: TileDefId;
  openings: EdgeMask;
  /** Klíč pole – určuje nerovnosti (stejné pole = stejný vzhled). */
  seed: string;
  infected?: boolean;
} & Omit<ComponentProps<"group">, "id">;

const columnMaterial = new THREE.MeshStandardMaterial({ color: "#ffffff", flatShading: true, roughness: 0.9, metalness: 0 });
const GLOW_GEOMETRY = new THREE.CylinderGeometry(0.34, 0.38, 0.04, 6);
const CAP_GEOMETRY = new THREE.ConeGeometry(0.13, 0.16, 6);
const STEM_GEOMETRY = new THREE.CylinderGeometry(0.035, 0.045, 0.14, 6);

/** Rekvizita, která k typu dlaždice patří (příšery, truhly a předměty kreslí deska podle stavu hry). */
const FEATURE: Partial<Record<TileDefId, string>> = { svatyne: "oltar", koren: "oblouk" };

export function Tile({ def, openings, seed, infected = false, ...group }: TileProps) {
  const cols = useMemo(() => tileColumns(def, openings, seed, infected), [def, openings, seed, infected]);
  const mesh = useRef<THREE.InstancedMesh>(null);
  const pal = tilePalette(def);

  useLayoutEffect(() => {
    const m = mesh.current!;
    const o = new THREE.Object3D();
    const color = new THREE.Color();
    cols.forEach((c, i) => {
      o.position.set(c.x, 0, c.z);
      o.scale.set(1, c.h, 1);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      m.setColorAt(i, color.set(c.color));
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
  }, [cols]);

  // houbičky zamoření na náhodných sloupcích podlahy
  const caps = useMemo(() => {
    if (!infected) return [];
    return cols.filter((c) => (c.kind === "floor" || c.kind === "path") && c.ring > 0 && noise(c.q, c.r, 5) > 0.6).slice(0, 7);
  }, [cols, infected]);

  const feature = FEATURE[def];
  const firstOpen = edgesOf(openings)[0] ?? 0;
  const dir = edgeDir(firstOpen);

  return (
    <group {...group}>
      <instancedMesh ref={mesh} args={[COLUMN_GEOMETRY, columnMaterial, cols.length]} castShadow receiveShadow />
      {pal.glow && (
        <mesh geometry={GLOW_GEOMETRY} position={[0, FLOOR_Y + 0.02, 0]}
          material={flatMaterial(pal.glow, { emissive: pal.glow, emissiveIntensity: 1.6 })} />
      )}
      {caps.map((c, i) => (
        <group key={i} position={[c.x + 0.1, c.h, c.z - 0.05]} rotation={[0, i, 0]} scale={0.8 + noise(c.r, c.q, 2) * 0.6}>
          <mesh geometry={STEM_GEOMETRY} position={[0, 0.07, 0]} material={flatMaterial(palette.mushroom.cap)} />
          <mesh geometry={CAP_GEOMETRY} position={[0, 0.2, 0]} castShadow
            material={flatMaterial(palette.spore.infected, { emissive: palette.spore.infected, emissiveIntensity: 0.9 })} />
        </group>
      ))}
      {feature && (
        <Suspense fallback={null}>
          <Model id={feature} position={[0, FLOOR_Y, 0]} rotation={[0, Math.atan2(dir.x, dir.z), 0]}
 />
        </Suspense>
      )}
    </group>
  );
}
