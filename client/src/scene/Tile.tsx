/**
 * Dlaždice ve scéně (krok 4.8): sloupky z `tileColumns` jako jeden InstancedMesh (1 draw call na dlaždici),
 * svítící deska uprostřed (svatyně, průchod, srdce…), houby při zamoření a rekvizita podle typu.
 */
import { Suspense, useLayoutEffect, useMemo, useRef, useState, type ComponentProps } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { edgesOf, type Edge, type EdgeMask, type TileDefId } from "@game/shared";
import { COLUMN_GEOMETRY, SIZE, flatMaterial, noise, palette } from "./style.ts";
import {
  edgeDir, FLOOR_Y, REVEAL_TIME, WATER_Y, revealDelay, revealPose, tileDecor, tilePalette, tileColumns, type GiantMushroom, type TileDecor,
} from "./tileLayout.ts";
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

// podzemní divočina: obří houby, svítící mech, vodní hladina
const GIANT_STEM = new THREE.CylinderGeometry(0.55, 0.85, 1, 7).translate(0, 0.5, 0);
const GIANT_CAP = new THREE.SphereGeometry(1, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2);
const GIANT_GILLS = new THREE.CylinderGeometry(0.92, 0.5, 0.18, 8);
const SPOT = new THREE.IcosahedronGeometry(0.12, 0);
const MOSS = new THREE.IcosahedronGeometry(0.11, 0).scale(1.3, 0.45, 1.3);
const WATER = new THREE.CylinderGeometry(SIZE.hex, SIZE.hex, 0.02, 6);
// štít hory: jehlan přes celý vršek sloupku (stejná šestiúhelníková stopa), špička vyosená = přírodní tvar
const PEAK = new THREE.ConeGeometry(SIZE.hex - SIZE.hexGap, 1, 6).translate(0, 0.5, 0);
const SNOW = new THREE.ConeGeometry((SIZE.hex - SIZE.hexGap) * 0.42, 0.42, 6).translate(0, 0.79, 0);
const peakMaterial = new THREE.MeshStandardMaterial({ flatShading: true, roughness: 0.95 });
const snowMaterial = new THREE.MeshStandardMaterial({ color: palette.rock.peak, flatShading: true, roughness: 0.7, emissive: palette.rock.peak, emissiveIntensity: 0.06 });
const mossMaterial = new THREE.MeshStandardMaterial({
  color: palette.moss.dim, emissive: palette.moss.glow, emissiveIntensity: 1.1, flatShading: true, roughness: 0.9,
});
const waterMaterial = new THREE.MeshStandardMaterial({
  color: palette.water.surface, emissive: palette.water.shallow, emissiveIntensity: 0.35, transparent: true, opacity: 0.6,
  roughness: 0.08, metalness: 0.2, depthWrite: false, flatShading: true,
});
let waterFrame = -1;
/** Hladina se pomalu „vlní“ jasem – jeden materiál pro všechny dlaždice, mění se jednou za snímek. */
function animateWater(t: number) {
  const f = Math.floor(t * 60);
  if (f === waterFrame) return;
  waterFrame = f;
  waterMaterial.emissiveIntensity = 0.3 + Math.sin(t * 1.7) * 0.08 + Math.sin(t * 3.1) * 0.04;
  mossMaterial.emissiveIntensity = 1.0 + Math.sin(t * 0.9) * 0.18;
}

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

  const decor = useMemo(() => tileDecor(def, cols, seed), [def, cols, seed]);
  useFrame(({ clock }) => { if (settled && (decor.water.length || decor.moss.length)) animateWater(clock.elapsedTime); });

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
      {settled && <Decor decor={decor} />}
      {settled && feature && (
        <Suspense fallback={null}>
          <Model id={feature} position={[0, FLOOR_Y, 0]} rotation={[0, Math.atan2(dir.x, dir.z), 0]}
 />
        </Suspense>
      )}
    </group>
  );
}

/** Ozdoby dlaždice: obří houby, svítící mech na stěnách, vodní hladina. */
function Decor({ decor }: { decor: TileDecor }) {
  const moss = useRef<THREE.InstancedMesh>(null);
  const water = useRef<THREE.InstancedMesh>(null);
  const peaks = useRef<THREE.InstancedMesh>(null);
  const snow = useRef<THREE.InstancedMesh>(null);
  const snowy = useMemo(() => decor.peaks.filter((p) => p.snow), [decor]);
  useLayoutEffect(() => {
    if (peaks.current) {
      const color = new THREE.Color();
      decor.peaks.forEach((p, i) => {
        tmp.position.set(p.x, p.y - 0.01, p.z);
        tmp.rotation.set(0, 0, 0);
        tmp.scale.set(1, p.h, 1);
        tmp.updateMatrix();
        peaks.current!.setMatrixAt(i, tmp.matrix);
        peaks.current!.setColorAt(i, color.set(p.color).multiplyScalar(1.08));
      });
      peaks.current.instanceMatrix.needsUpdate = true;
      if (peaks.current.instanceColor) peaks.current.instanceColor.needsUpdate = true;
    }
    if (snow.current) {
      snowy.forEach((p, i) => {
        tmp.position.set(p.x, p.y - 0.01, p.z);
        tmp.rotation.set(0, 0, 0);
        tmp.scale.set(1, p.h, 1);
        tmp.updateMatrix();
        snow.current!.setMatrixAt(i, tmp.matrix);
      });
      snow.current.instanceMatrix.needsUpdate = true;
    }
    if (moss.current) {
      decor.moss.forEach((m, i) => {
        tmp.position.set(m.x, m.y + 0.02, m.z);
        tmp.rotation.set(0, m.s * 5, 0);
        tmp.scale.setScalar(m.s);
        tmp.updateMatrix();
        moss.current!.setMatrixAt(i, tmp.matrix);
      });
      moss.current.instanceMatrix.needsUpdate = true;
    }
    if (water.current) {
      decor.water.forEach((c, i) => {
        tmp.position.set(c.x, WATER_Y, c.z);
        tmp.rotation.set(0, 0, 0);
        tmp.scale.setScalar(1);
        tmp.updateMatrix();
        water.current!.setMatrixAt(i, tmp.matrix);
      });
      water.current.instanceMatrix.needsUpdate = true;
    }
  }, [decor]);
  return (
    <>
      {decor.mushrooms.map((m, i) => <GiantMushroomMesh key={i} m={m} />)}
      {decor.moss.length > 0 && <instancedMesh ref={moss} args={[MOSS, mossMaterial, decor.moss.length]} />}
      {decor.peaks.length > 0 && <instancedMesh ref={peaks} args={[PEAK, peakMaterial, decor.peaks.length]} castShadow receiveShadow />}
      {snowy.length > 0 && <instancedMesh ref={snow} args={[SNOW, snowMaterial, snowy.length]} castShadow />}
      {decor.water.length > 0 && <instancedMesh ref={water} args={[WATER, waterMaterial, decor.water.length]} renderOrder={1} />}
    </>
  );
}

/** Obří houba – low-poly třeň, klobouk, svítící lupeny pod kloboukem a tečky navrchu. */
function GiantMushroomMesh({ m }: { m: GiantMushroom }) {
  const stemW = m.r * 0.32;
  const glow = flatMaterial(m.color, { emissive: m.color, emissiveIntensity: 1.6 });
  return (
    <group position={[m.x, FLOOR_Y - 0.04, m.z]} rotation={[m.tilt, m.turn, m.tilt * 0.5]}>
      <mesh geometry={GIANT_STEM} scale={[stemW, m.h, stemW]} material={flatMaterial(palette.mushroom.cap)} castShadow />
      <mesh geometry={GIANT_GILLS} position={[0, m.h - 0.02, 0]} scale={[m.r, 1, m.r]} material={glow} />
      <mesh geometry={GIANT_CAP} position={[0, m.h, 0]} scale={[m.r, m.r * 0.62, m.r]} castShadow
        material={flatMaterial(m.color, { emissive: m.color, emissiveIntensity: 0.18 })} />
      {[0, 1, 2, 3].map((k) => {
        const a = m.turn + k * 1.7;
        const d = m.r * (k === 0 ? 0.1 : 0.55);
        return (
          <mesh key={k} geometry={SPOT} material={flatMaterial(palette.mushroom.cap, { emissive: palette.mushroom.cap, emissiveIntensity: 0.6 })}
            position={[Math.cos(a) * d, m.h + m.r * (k === 0 ? 0.6 : 0.42), Math.sin(a) * d]} scale={m.r * 1.4} />
        );
      })}
    </group>
  );
}
