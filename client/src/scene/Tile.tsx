/**
 * Dlaždice ve scéně (krok 4.8): sloupky z `tileColumns` jako jeden InstancedMesh (1 draw call na dlaždici),
 * svítící deska uprostřed (svatyně, průchod, srdce…), houby při zamoření a rekvizita podle typu.
 */
import { Suspense, useLayoutEffect, useMemo, useRef, useState, type ComponentProps } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { edgesOf, type Edge, type EdgeMask, type TileDefId } from "@game/shared";
import { COLUMN_GEOMETRY, flatMaterial, noise, palette } from "./style.ts";
import { edgeDir, FLOOR_Y, REVEAL_TIME, revealDelay, revealPose, tilePalette, tileColumns } from "./tileLayout.ts";
import { Model } from "./Model.tsx";
import { Spores } from "./effects/Spores.tsx";
import { Mist } from "./effects/Mist.tsx";
import { columnShade, makeColumnMaterial } from "./columnMaterial.ts";

export type TileProps = {
  def: TileDefId;
  openings: EdgeMask;
  /** Klíč pole – určuje nerovnosti (stejné pole = stejný vzhled). */
  seed: string;
  infected?: boolean;
  /** Animace odkrytí (krok 4.9): sloupky vyjedou zespodu od hrany `from`, po `delay` sekundách. */
  reveal?: { from: Edge | null; delay?: number; onDone?: () => void };
} & Omit<ComponentProps<"group">, "id">;

const columnMaterial = makeColumnMaterial();
const GLOW_GEOMETRY = new THREE.CylinderGeometry(0.34, 0.38, 0.04, 6);
const CAP_GEOMETRY = new THREE.ConeGeometry(0.13, 0.16, 6);
const STEM_GEOMETRY = new THREE.CylinderGeometry(0.035, 0.045, 0.14, 6);

/** Rekvizita, která k typu dlaždice patří (příšery, truhly a předměty kreslí deska podle stavu hry). */
const FEATURE: Partial<Record<TileDefId, string>> = { svatyne: "oltar", koren: "oblouk" };

const tmp = new THREE.Object3D();

export function Tile({ def, openings, seed, infected = false, reveal, ...group }: TileProps) {
  const cols = useMemo(() => tileColumns(def, openings, seed, infected), [def, openings, seed, infected]);
  const mesh = useRef<THREE.InstancedMesh>(null);
  const pal = tilePalette(def);
  // odkrytí: čas začátku (s) a zpoždění jednotlivých sloupků; po doběhnutí se ukážou ozdoby
  const start = useRef<number | null>(null);
  const [settled, setSettled] = useState(!reveal);
  const delays = useMemo(() => cols.map((c) => revealDelay(c, reveal?.from ?? null, seed.length)), [cols, reveal?.from, seed]);

  /** Zapíše polohy sloupků; t = čas od začátku odkrytí, null = hotová dlaždice. */
  const place = (t: number | null) => {
    const m = mesh.current!;
    cols.forEach((c, i) => {
      const p = t === null ? { y: 0, h: c.h, visible: true } : revealPose(c, t, delays[i]);
      tmp.position.set(c.x, p.y, c.z);
      tmp.scale.set(p.visible ? 1 : 0.0001, p.h, p.visible ? 1 : 0.0001);
      tmp.updateMatrix();
      m.setMatrixAt(i, tmp.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  };

  useLayoutEffect(() => {
    const m = mesh.current!;
    const color = new THREE.Color();
    const shade = columnShade(cols); // podlaha u stěn tmavší (zapečené stínění)
    cols.forEach((c, i) => m.setColorAt(i, color.set(c.color).multiplyScalar(shade[i])));
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    place(settled ? null : 0);
    m.computeBoundingSphere();
    m.boundingSphere!.radius += 1.5; // sloupky během odkrytí vyjíždějí zespodu
  }, [cols]); // eslint-disable-line react-hooks/exhaustive-deps

  useFrame(({ clock }) => {
    if (settled || !reveal) return;
    start.current ??= clock.elapsedTime + (reveal.delay ?? 0);
    const t = clock.elapsedTime - start.current;
    if (t < 0) return;
    if (t >= REVEAL_TIME) {
      place(null);
      setSettled(true);
      reveal.onDone?.();
    } else place(t);
  });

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
      {settled && pal.glow && (
        <mesh geometry={GLOW_GEOMETRY} position={[0, FLOOR_Y + 0.02, 0]}
          material={flatMaterial(pal.glow, { emissive: pal.glow, emissiveIntensity: 2.6 })} />
      )}
      {settled && caps.map((c, i) => (
        <group key={i} position={[c.x + 0.1, c.h, c.z - 0.05]} rotation={[0, i, 0]} scale={0.8 + noise(c.r, c.q, 2) * 0.6}>
          <mesh geometry={STEM_GEOMETRY} position={[0, 0.07, 0]} material={flatMaterial(palette.mushroom.cap)} />
          <mesh geometry={CAP_GEOMETRY} position={[0, 0.2, 0]} castShadow
            material={flatMaterial(palette.spore.infected, { emissive: palette.spore.infected, emissiveIntensity: 0.9 })} />
        </group>
      ))}
      {settled && infected && (
        <>
          <Spores seed={seed.length * 7 + cols.length} />
          <Mist color={palette.spore.infected} />
        </>
      )}
      {settled && def === "srdce" && <Mist color={pal.glow} opacity={0.09} />}
      {settled && feature && (
        <Suspense fallback={null}>
          <Model id={feature} position={[0, FLOOR_Y, 0]} rotation={[0, Math.atan2(dir.x, dir.z), 0]}
 />
        </Suspense>
      )}
    </group>
  );
}
