/**
 * Úvodní scéna za menu a lobby (krok 5.1): Brána chrámu, kolem ní se postupně odkryjí dlaždice
 * a na Bráně stojí hrdinové. V lobby jen ti, které si hráči vybrali.
 */
import { neighbor, hexKey, maskOf, opposite, HEROES, ORIGIN, type Edge, type HeroId, type TileDefId } from "@game/shared";
import { Tile } from "./Tile.tsx";
import { Model, modelUrl } from "./Model.tsx";
import { tileCenter } from "./style.ts";
import { FLOOR_Y } from "./tileLayout.ts";
import { Html, useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { EmoteBubble, type EmoteShow } from "../ui/Emotes.tsx";

/** Sousedé Brány: typ a druhý průchod (první vždy míří k Bráně). */
const RING: { edge: Edge; def: TileDefId; extra: Edge[] }[] = [
  { edge: 0, def: "chodba", extra: [0] },
  { edge: 1, def: "doupe", extra: [2] },
  { edge: 2, def: "svatyne", extra: [0, 2] },
  { edge: 3, def: "pokladnice", extra: [] },
  { edge: 4, def: "koren", extra: [1] },
  { edge: 5, def: "zamoreny", extra: [3, 5] },
];

const ALL_HEROES = Object.keys(HEROES) as HeroId[];
const GAME_MODELS = [...ALL_HEROES, "bedla", "oblacek", "had", "kostlivec", "mimik", "obr", "matka", "queen",
  "truhla", "klic", "kostka", "items", "oltar", "oblouk"];

export type MenuHero = { id: HeroId; label?: string; mine?: boolean; emote?: EmoteShow };

const RING_GEO = new THREE.RingGeometry(0.34, 0.44, 6).rotateX(-Math.PI / 2);

/**
 * `heroes` – kdo stojí na Bráně (v lobby jen vybraní, s přezdívkou hráče),
 * `highlight` – hrdina, na kterého hráč v lobby najel myší: vystoupí dopředu a svítí pod ním kruh.
 */
export function MenuScene({ heroes = ALL_HEROES.map((id) => ({ id })), highlight = null }: {
  heroes?: MenuHero[]; highlight?: HeroId | null;
}) {
  // v menu a lobby je čas: na pozadí stáhnout modely pro hru, ať pak deska naskočí hned (vylepšení 3)
  useEffect(() => {
    const t = setTimeout(() => GAME_MODELS.forEach((id) => useGLTF.preload(modelUrl(id))), 2500);
    return () => clearTimeout(t);
  }, []);
  // zvýrazněný hrdina, který zatím nikomu nepatří, se ukáže jako „náhled“
  const shown = highlight && !heroes.some((h) => h.id === highlight) ? [...heroes, { id: highlight, preview: true }] : heroes;
  return (
    <group>
      <Tile def="brana" openings={maskOf([0, 1, 2, 3, 4, 5])} seed="0,0" reveal={{ from: null, delay: 0.2 }} />
      {RING.map(({ edge, def, extra }, i) => {
        const key = hexKey(neighbor(ORIGIN, edge));
        const toGate = opposite(edge);
        return (
          <Tile key={key} def={def} openings={maskOf([toGate, ...extra])} seed={key} position={tileCenter(key)}
            infected={def === "zamoreny"} reveal={{ from: toGate, delay: 1.1 + i * 0.3 }} />
        );
      })}
      {shown.map((h) => (
        <GateHero key={h.id} hero={h} lit={h.id === highlight} preview={"preview" in h} />
      ))}
    </group>
  );
}

function GateHero({ hero, lit, preview }: { hero: MenuHero; lit: boolean; preview: boolean }) {
  const g = useRef<THREE.Group>(null);
  // pevné místo podle hrdiny – při výběru v lobby nikdo neposkakuje
  const a = (ALL_HEROES.indexOf(hero.id) / ALL_HEROES.length) * Math.PI * 2 + Math.PI / 6;
  useFrame((_, dt) => {
    if (!g.current) return;
    const r = lit ? 1.45 : 1.05; // zvýrazněný vystoupí z kruhu ven
    const k = Math.min(1, dt * 8);
    g.current.position.x += (Math.sin(a) * r - g.current.position.x) * k;
    g.current.position.z += (Math.cos(a) * r - g.current.position.z) * k;
    const sc = g.current.scale.x + ((lit ? 1.18 : 1) - g.current.scale.x) * k;
    g.current.scale.setScalar(sc);
  });
  return (
    <group ref={g} position={[Math.sin(a) * 1.05, FLOOR_Y, Math.cos(a) * 1.05]}>
      <Model id={hero.id} animation="idle" rotation={[0, a, 0]} />
      {(lit || hero.mine) && (
        <mesh geometry={RING_GEO} position={[0, 0.02, 0]}>
          <meshBasicMaterial color={hero.mine ? "#9be36b" : "#e3c76b"} transparent opacity={preview ? 0.5 : 0.9} toneMapped={false} />
        </mesh>
      )}
      <EmoteBubble emote={hero.emote} y={1.75} />
      {hero.label && (
        <Html position={[0, 1.25, 0]} center distanceFactor={9} zIndexRange={[5, 0]} style={{ pointerEvents: "none" }}>
          <div className={`hero-tag${hero.mine ? " mine" : ""}`}>{hero.label}</div>
        </Html>
      )}
    </group>
  );
}
