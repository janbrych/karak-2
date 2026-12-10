/**
 * Dlaždice ve scéně (krok 4.8): sloupky z `tileColumns` jako jeden InstancedMesh (1 draw call na dlaždici),
 * svítící deska uprostřed (svatyně, průchod, srdce…), houby při zamoření a rekvizita podle typu.
 */
import { Suspense, useLayoutEffect, useMemo, useRef, useState, type ComponentProps } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { edgesOf, type Edge, type EdgeMask, type TileDefId } from "@game/shared";
import { COLUMN_GEOMETRY, flatMaterial, palette } from "./style.ts";
import {
  edgeDir, FLOOR_Y, REVEAL_TIME, revealDelay, revealPose, tileDecor, tilePalette, tileColumns, type GiantMushroom, type TileDecor,
} from "./tileLayout.ts";
import { Model } from "./Model.tsx";
import { Mist } from "./effects/Mist.tsx";
import { columnShade, makeColumnMaterial } from "./columnMaterial.ts";

export type TileProps = {
  def: TileDefId;
  openings: EdgeMask;
  /** Klíč pole – určuje nerovnosti (stejné pole = stejný vzhled). */
  seed: string;
  /** Animace odkrytí: sloupky vyjedou zespodu od hrany `from`, po `delay` sekundách. */
  reveal?: { from: Edge | null; delay?: number; onDone?: () => void };
} & Omit<ComponentProps<"group">, "id">;

const columnMaterial = makeColumnMaterial();
const GLOW_GEOMETRY = new THREE.CylinderGeometry(0.34, 0.38, 0.04, 6);

// louka, les, skály
const CAP = new THREE.SphereGeometry(1, 7, 3, 0, Math.PI * 2, 0, Math.PI / 2);
const STEM = new THREE.CylinderGeometry(0.5, 0.7, 1, 6).translate(0, 0.5, 0);
const SPOT = new THREE.IcosahedronGeometry(0.12, 0);
const TRUNK = new THREE.CylinderGeometry(0.06, 0.09, 1, 5).translate(0, 0.5, 0);
const CROWN = new THREE.ConeGeometry(1, 1, 7).translate(0, 0.5, 0);
const BOULDER = new THREE.DodecahedronGeometry(1, 0).scale(1, 0.7, 1);
const leafMaterial = new THREE.MeshStandardMaterial({ flatShading: true, roughness: 0.9 });
const boulderMaterial = new THREE.MeshStandardMaterial({ flatShading: true, roughness: 0.95 });

/** Rekvizita, která k typu dílku patří. */
const FEATURE: Partial<Record<TileDefId, string>> = { brana: "oblouk" };

const tmp = new THREE.Object3D();

export function Tile({ def, openings, seed, reveal, ...group }: TileProps) {
  const cols = useMemo(() => tileColumns(def, openings, seed), [def, openings, seed]);
  const mesh = useRef<THREE.InstancedMesh>(null);
  const pal = tilePalette(def);
  const start = useRef<number | null>(null);
  const [settled, setSettled] = useState(!reveal);
  const delays = useMemo(() => cols.map((c) => revealDelay(c, reveal?.from ?? null, seed.length)), [cols, reveal?.from, seed]);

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
    const shade = columnShade(cols);
    cols.forEach((c, i) => m.setColorAt(i, color.set(c.color).multiplyScalar(shade[i])));
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    place(settled ? null : 0);
    m.computeBoundingSphere();
    m.boundingSphere!.radius += 1.5;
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

  const decor = useMemo(() => tileDecor(def, cols, seed), [def, cols, seed]);
  const feature = FEATURE[def];
  const firstOpen = edgesOf(openings)[0] ?? 0;
  const dir = edgeDir(firstOpen);

  return (
    <group {...group}>
      <instancedMesh ref={mesh} args={[COLUMN_GEOMETRY, columnMaterial, cols.length]} castShadow receiveShadow />
      {settled && pal.glow && (
        <mesh geometry={GLOW_GEOMETRY} position={[0, FLOOR_Y + 0.02, 0]}
          material={flatMaterial(pal.glow, { emissive: pal.glow, emissiveIntensity: 1.2 })} />
      )}
      {settled && def === "srdce" && <Mist color={pal.glow!} opacity={0.12} />}
      {settled && <Decor decor={decor} />}
      {settled && feature && (
        <Suspense fallback={null}>
          <Model id={feature} position={[0, FLOOR_Y, -1.2]} scale={0.8} rotation={[0, Math.atan2(dir.x, dir.z), 0]} />
        </Suspense>
      )}
    </group>
  );
}

/** Ozdoby dílku: stromy, balvany, houby. */
function Decor({ decor }: { decor: TileDecor }) {
  const trunks = useRef<THREE.InstancedMesh>(null);
  const crowns = useRef<THREE.InstancedMesh>(null);
  const tops = useRef<THREE.InstancedMesh>(null);
  const rocks = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const color = new THREE.Color();
    decor.trees.forEach((t, i) => {
      tmp.rotation.set(0, t.turn, 0);
      tmp.position.set(t.x, FLOOR_Y - 0.02, t.z);
      tmp.scale.set(1, t.h * 0.45, 1);
      tmp.updateMatrix();
      trunks.current?.setMatrixAt(i, tmp.matrix);
      tmp.position.set(t.x, FLOOR_Y + t.h * 0.3, t.z);
      tmp.scale.set(t.r, t.h * 0.6, t.r);
      tmp.updateMatrix();
      crowns.current?.setMatrixAt(i, tmp.matrix);
      crowns.current?.setColorAt(i, color.set(t.color));
      tmp.position.set(t.x, FLOOR_Y + t.h * 0.62, t.z);
      tmp.scale.set(t.r * 0.72, t.h * 0.48, t.r * 0.72);
      tmp.updateMatrix();
      tops.current?.setMatrixAt(i, tmp.matrix);
      tops.current?.setColorAt(i, color.set(t.color).multiplyScalar(1.12));
    });
    decor.boulders.forEach((b, i) => {
      tmp.rotation.set(0, b.turn, 0);
      tmp.position.set(b.x, b.y + b.s * 0.25, b.z);
      tmp.scale.setScalar(b.s);
      tmp.updateMatrix();
      rocks.current?.setMatrixAt(i, tmp.matrix);
      rocks.current?.setColorAt(i, color.set(b.color));
    });
    for (const m of [trunks, crowns, tops, rocks]) {
      if (!m.current) continue;
      m.current.instanceMatrix.needsUpdate = true;
      if (m.current.instanceColor) m.current.instanceColor.needsUpdate = true;
    }
  }, [decor]);
  const n = decor.trees.length;
  return (
    <>
      {n > 0 && <instancedMesh ref={trunks} args={[TRUNK, flatMaterial(palette.terrain.trunk), n]} castShadow />}
      {n > 0 && <instancedMesh ref={crowns} args={[CROWN, leafMaterial, n]} castShadow receiveShadow />}
      {n > 0 && <instancedMesh ref={tops} args={[CROWN, leafMaterial, n]} castShadow />}
      {decor.boulders.length > 0 && <instancedMesh ref={rocks} args={[BOULDER, boulderMaterial, decor.boulders.length]} castShadow receiveShadow />}
      {decor.mushrooms.map((m, i) => <MushroomMesh key={i} m={m} />)}
    </>
  );
}

/** Houba na louce – třeň, klobouk s tečkami. */
function MushroomMesh({ m }: { m: GiantMushroom }) {
  const stemW = m.r * 0.32;
  return (
    <group position={[m.x, FLOOR_Y - 0.02, m.z]} rotation={[m.tilt, m.turn, m.tilt * 0.5]}>
      <mesh geometry={STEM} scale={[stemW, m.h, stemW]} material={flatMaterial(palette.terrain.stem)} castShadow />
      <mesh geometry={CAP} position={[0, m.h, 0]} scale={[m.r, m.r * 0.62, m.r]} castShadow material={flatMaterial(m.color)} />
      {[0, 1, 2].map((k) => {
        const a = m.turn + k * 2.1;
        const d = m.r * 0.5;
        return <mesh key={k} geometry={SPOT} material={flatMaterial(palette.terrain.stem)}
          position={[Math.cos(a) * d, m.h + m.r * 0.45, Math.sin(a) * d]} scale={m.r * 1.2} />;
      })}
    </group>
  );
}
