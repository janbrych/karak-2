/**
 * Města a armády na desce (pravidla 4.0, kap. 7 a 8).
 *
 *  - `CityModel`: hradní věž v barvě majitele, kolem ní domek za každou postavenou budovu.
 *  - `Escort`: oddíly cupitají za hrdinou (skřet a střelec = chodící houbičky, mág a obr = krystaloví golemové).
 * Vše low-poly z primitiv, žádné modely navíc.
 */
import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { BuildingId, UnitId } from "@game/shared";

type Look = "tabor" | "kovarna" | "kasarna";
import { flatMaterial } from "../style.ts";

const HEX = (r: number, h: number) => new THREE.CylinderGeometry(r, r, h, 6);
const G = {
  tent: new THREE.ConeGeometry(0.55, 0.85, 6).translate(0, 0.42, 0),
  tentDoor: new THREE.PlaneGeometry(0.26, 0.42),
  pole: new THREE.CylinderGeometry(0.025, 0.025, 1.25, 4).translate(0, 0.62, 0),
  flag: new THREE.PlaneGeometry(0.34, 0.2).translate(0.17, 0, 0),
  ember: new THREE.IcosahedronGeometry(0.11, 0),
  log: new THREE.CylinderGeometry(0.04, 0.04, 0.32, 5).rotateZ(Math.PI / 2),
  base: HEX(0.6, 0.18).translate(0, 0.09, 0),
  forge: new THREE.BoxGeometry(0.62, 0.42, 0.5).translate(0, 0.39, 0),
  chimney: new THREE.CylinderGeometry(0.1, 0.14, 0.9, 6).translate(0, 0.45, 0),
  anvil: new THREE.BoxGeometry(0.3, 0.12, 0.14),
  anvilFoot: new THREE.BoxGeometry(0.12, 0.16, 0.1),
  tower: new THREE.CylinderGeometry(0.4, 0.48, 1.05, 6).translate(0, 0.52, 0),
  merlon: new THREE.BoxGeometry(0.13, 0.14, 0.13),
  roof: new THREE.ConeGeometry(0.34, 0.42, 6).translate(0, 0.21, 0),
  gate: new THREE.PlaneGeometry(0.22, 0.34),
  pipCap: new THREE.SphereGeometry(0.075, 6, 3, 0, Math.PI * 2, 0, Math.PI / 2),
  pipStem: new THREE.CylinderGeometry(0.02, 0.028, 0.1, 5).translate(0, 0.05, 0),
  crystal: new THREE.OctahedronGeometry(0.07, 0).scale(0.7, 1.6, 0.7),
  // družina
  skretStem: new THREE.CylinderGeometry(0.06, 0.08, 0.2, 6).translate(0, 0.1, 0),
  skretCap: new THREE.SphereGeometry(0.14, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2),
  eye: new THREE.SphereGeometry(0.018, 4, 3),
  golemBody: new THREE.OctahedronGeometry(0.17, 0).scale(1, 1.35, 0.85),
  golemArm: new THREE.OctahedronGeometry(0.07, 0).scale(0.8, 1.8, 0.8),
  golemHead: new THREE.OctahedronGeometry(0.08, 0),
};

const M = {
  stone: flatMaterial("#6d6a5e"),
  darkStone: flatMaterial("#45433c"),
  wood: flatMaterial("#6b4a2b"),
  iron: flatMaterial("#3a3d42", { roughness: 0.5 }),
  fire: flatMaterial("#ff8a2a", { emissive: "#ff6a10", emissiveIntensity: 2.4 }),
  door: flatMaterial("#1a1410"),
  mushroom: flatMaterial("#e0563f", { emissive: "#ff7a50", emissiveIntensity: 0.9 }),
  stem: flatMaterial("#efe3c8"),
  crystal: flatMaterial("#7fe3ff", { emissive: "#3fc8ff", emissiveIntensity: 1.6 }),
  eyes: flatMaterial("#101010"),
};

/** Budova stojí stranou od středu dlaždice, kde se drží hrdinové; velikostí se blíží figurce. */
export const BUILDING_AT: [number, number, number] = [-0.8, 0, -0.55];
export const BUILDING_SCALE = 1.25;

const cloth = (color: string) => flatMaterial(color, { emissive: color, emissiveIntensity: 0.25 });
const flags = new Map<string, THREE.Material>();
/** Prapor je jen rovina – musí být vidět z obou stran. */
function flagMat(color: string): THREE.Material {
  let m = flags.get(color);
  if (!m) { m = cloth(color).clone(); m.side = THREE.DoubleSide; flags.set(color, m); }
  return m;
}

/** Plamínek, který mihotá. */
function Flame({ position, scale = 1 }: { position: [number, number, number]; scale?: number }) {
  const ref = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    const m = ref.current;
    if (!m) return;
    const t = clock.elapsedTime * 9 + position[0] * 7;
    const s = scale * (1 + Math.sin(t) * 0.12 + Math.sin(t * 2.3) * 0.06);
    m.scale.set(s, s * 1.3, s);
    m.rotation.y = t * 0.2;
  });
  return <mesh ref={ref} geometry={G.ember} material={M.fire} position={position} />;
}

/** Budova na dlaždici. `color` = barva majitele. */
export function BuildingModel({ kind, color }: { kind: Look; color: string }) {
  const c = cloth(color);
  if (kind === "tabor") {
    return (
      <group>
        <mesh geometry={G.tent} material={c} castShadow receiveShadow />
        <mesh geometry={G.tentDoor} material={M.door} position={[0, 0.22, 0.49]} rotation={[-0.55, 0, 0]} />
        <mesh geometry={G.pole} material={M.wood} position={[0, 0.3, 0]} />
        <mesh geometry={G.flag} material={flagMat(color)} position={[0.02, 1.42, 0]} />
        {/* ohniště */}
        <group position={[0.62, 0, 0.32]}>
          <mesh geometry={G.log} material={M.wood} position={[0, 0.04, 0]} rotation={[0, 0.6, 0]} />
          <mesh geometry={G.log} material={M.wood} position={[0, 0.04, 0]} rotation={[0, -0.6, 0]} />
          <Flame position={[0, 0.14, 0]} />
        </group>
      </group>
    );
  }
  if (kind === "kovarna") {
    return (
      <group>
        <mesh geometry={G.base} material={M.darkStone} receiveShadow />
        <mesh geometry={G.forge} material={M.stone} castShadow />
        <mesh geometry={G.chimney} material={M.darkStone} position={[-0.18, 0.6, -0.12]} castShadow />
        <Flame position={[-0.18, 1.55, -0.12]} scale={0.7} />
        {/* výheň vpředu */}
        <mesh geometry={G.gate} material={M.fire} position={[0.08, 0.36, 0.255]} scale={[0.9, 0.6, 1]} />
        <group position={[0.42, 0.18, 0.32]}>
          <mesh geometry={G.anvilFoot} material={M.iron} position={[0, 0.08, 0]} />
          <mesh geometry={G.anvil} material={M.iron} position={[0, 0.2, 0]} />
        </group>
        <mesh geometry={G.flag} material={flagMat(color)} position={[0.3, 0.75, -0.2]} />
      </group>
    );
  }
  return (
    <group>
      <mesh geometry={G.base} material={M.darkStone} receiveShadow />
      <mesh geometry={G.tower} material={M.stone} castShadow />
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
        return <mesh key={i} geometry={G.merlon} material={M.stone} position={[Math.cos(a) * 0.36, 1.12, Math.sin(a) * 0.36]} rotation={[0, -a, 0]} />;
      })}
      <mesh geometry={G.roof} material={c} position={[0, 1.08, 0]} castShadow />
      <mesh geometry={G.pole} material={M.wood} position={[0, 1.1, 0]} scale={[1, 0.55, 1]} />
      <mesh geometry={G.flag} material={flagMat(color)} position={[0.02, 1.72, 0]} />
      <mesh geometry={G.gate} material={M.door} position={[0, 0.2, 0.43]} />
    </group>
  );
}

const HOUSE = new THREE.BoxGeometry(0.34, 0.28, 0.3).translate(0, 0.14, 0);
const HOUSE_ROOF = new THREE.ConeGeometry(0.3, 0.26, 4).rotateY(Math.PI / 4).translate(0, 0.41, 0);
const LOOK_OF: Record<BuildingId, Look> = { kasarna: "kasarna", strelnice: "tabor", vez: "kasarna", staj: "tabor", kruh: "kovarna", korouhve: "tabor" };

/** Město hráče: věž uprostřed, domky (budovy) kolem. */
export function CityModel({ color, built }: { color: string; built: readonly BuildingId[] }) {
  return (
    <group>
      <group scale={1.1}><BuildingModel kind="kasarna" color={color} /></group>
      {built.map((b, i) => {
        const a = (i / 6) * Math.PI * 2 + 0.4;
        const pos: [number, number, number] = [Math.cos(a) * 0.72, 0, Math.sin(a) * 0.72];
        return (
          <group key={b} position={pos} rotation={[0, -a, 0]}>
            {LOOK_OF[b] === "tabor" ? (
              <group scale={0.5}><BuildingModel kind="tabor" color={color} /></group>
            ) : (
              <>
                <mesh geometry={HOUSE} material={M.stone} castShadow receiveShadow />
                <mesh geometry={HOUSE_ROOF} material={cloth(color)} castShadow />
              </>
            )}
          </group>
        );
      })}
    </group>
  );
}

/** Jednotka je zhruba v půlce výšky hrdiny. */
const UNIT_SCALE = 1.35;

/** Rozestavení družiny za hrdinou (vlevo a vpravo vzadu). */
const SLOTS: [number, number][] = [[-0.42, -0.34], [0.42, -0.34], [-0.2, -0.62], [0.2, -0.62], [-0.62, -0.05], [0.62, -0.05]];

/** Jednotky, které cupitají za hrdinou se zpožděním. */
export function Escort({ units, target, facing, color }: { units: readonly UnitId[]; target: THREE.Vector3; facing: number; color: string }) {
  return (
    <>
      {units.slice(0, SLOTS.length).map((u, i) => (
        <Follower key={`${u}-${i}`} unit={u === "mag" || u === "obr" ? "golem" : "skret"} target={target} facing={facing} slot={SLOTS[i]} color={color} seed={i} />
      ))}
    </>
  );
}

function Follower({ unit, target, facing, slot, color, seed }: {
  unit: "skret" | "golem"; target: THREE.Vector3; facing: number; slot: [number, number]; color: string; seed: number;
}) {
  const ref = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const goal = useRef(new THREE.Vector3());
  const placed = useRef(false);
  useFrame(({ clock }, dt) => {
    const g = ref.current;
    if (!g) return;
    // místo za hrdinou otočené podle toho, kam hrdina kouká
    const cos = Math.cos(facing), sin = Math.sin(facing);
    goal.current.set(target.x + slot[0] * cos + slot[1] * sin, target.y, target.z - slot[0] * sin + slot[1] * cos);
    if (!placed.current || g.position.distanceTo(goal.current) > 7) { g.position.copy(goal.current); placed.current = true; }
    const d = g.position.distanceTo(goal.current);
    g.position.lerp(goal.current, Math.min(1, dt * 3.2));
    if (d > 0.05) g.rotation.y = Math.atan2(goal.current.x - g.position.x, goal.current.z - g.position.z);
    else g.rotation.y += (facing - g.rotation.y) * Math.min(1, dt * 4);
    const t = clock.elapsedTime * (d > 0.05 ? 14 : 2.5) + seed * 2;
    if (body.current) body.current.position.y = d > 0.05 ? Math.abs(Math.sin(t)) * 0.07 : Math.sin(t) * 0.015 + (unit === "golem" ? 0.05 : 0);
  });
  return (
    <group ref={ref} scale={UNIT_SCALE}>
      <group ref={body}>
        {unit === "skret" ? (
          <>
            <mesh geometry={G.skretStem} material={M.stem} castShadow />
            <mesh geometry={G.skretCap} material={cloth(color)} position={[0, 0.19, 0]} castShadow />
            <mesh geometry={G.eye} material={M.eyes} position={[-0.03, 0.13, 0.065]} />
            <mesh geometry={G.eye} material={M.eyes} position={[0.03, 0.13, 0.065]} />
          </>
        ) : (
          <>
            <mesh geometry={G.golemBody} material={M.crystal} position={[0, 0.26, 0]} castShadow />
            <mesh geometry={G.golemHead} material={cloth(color)} position={[0, 0.56, 0]} />
            <mesh geometry={G.golemArm} material={M.crystal} position={[-0.2, 0.24, 0]} rotation={[0, 0, 0.3]} />
            <mesh geometry={G.golemArm} material={M.crystal} position={[0.2, 0.24, 0]} rotation={[0, 0, -0.3]} />
          </>
        )}
      </group>
    </group>
  );
}
