/**
 * Ukázka dílků (`?dlazdice`) – všechny typy na herní mřížce, města a oddíly.
 */
import { useState } from "react";
import { OrbitControls } from "@react-three/drei";
import { hexKey, maskOf, type BuildingId, type Edge, type Hex, type TileDefId } from "@game/shared";
import { GameCanvas } from "../scene/GameCanvas.tsx";
import { Tile } from "../scene/Tile.tsx";
import { palette, tileCenter } from "../scene/style.ts";
import { FLOOR_Y } from "../scene/tileLayout.ts";
import { CityModel, Escort } from "../scene/board/Camp.tsx";
import * as THREE from "three";

const CITIES: { key: string; built: BuildingId[] }[] = [
  { key: "0,-1", built: [] },
  { key: "-1,0", built: ["kasarna", "vez", "staj"] },
  { key: "1,0", built: ["kasarna", "strelnice", "vez", "staj", "kruh", "korouhve"] },
];
const ESCORT_AT = tileCenter("1,-1" as never).setY(FLOOR_Y).add(new THREE.Vector3(0.6, 0, 0.5));

const ALL: Edge[] = [0, 1, 2, 3, 4, 5];
/** Rozložení: Brána uprostřed, kolem ní ostatní typy. */
const LAYOUT: { hex: Hex; def: TileDefId; open: Edge[] }[] = [
  { hex: { q: 0, r: 0 }, def: "brana", open: ALL },
  { hex: { q: 0, r: -1 }, def: "louka", open: ALL },
  { hex: { q: 1, r: -1 }, def: "les", open: [0, 1, 3, 4] },
  { hex: { q: 1, r: 0 }, def: "skaly", open: [0, 2, 4] },
  { hex: { q: 0, r: 1 }, def: "louka_les", open: [0, 1, 2, 3, 4] },
  { hex: { q: -1, r: 1 }, def: "louka_skaly", open: [0, 1, 2, 3] },
  { hex: { q: -1, r: 0 }, def: "les_skaly", open: ALL },
  { hex: { q: 0, r: -2 }, def: "velka_louka", open: ALL },
  { hex: { q: 2, r: -1 }, def: "hvozd", open: [0, 1, 3, 4] },
  { hex: { q: -2, r: 1 }, def: "lom", open: [0, 2, 4] },
  { hex: { q: 1, r: 1 }, def: "srdce", open: [0, 1, 2, 3, 4] },
  { hex: { q: -1, r: -1 }, def: "hvozd_louka", open: ALL },
  { hex: { q: 2, r: 0 }, def: "lom_louka", open: [0, 1, 2, 3] },
  { hex: { q: -2, r: 2 }, def: "lom_hvozd", open: ALL },
];

export function TileDemo() {
  const [round, setRound] = useState(0); // každé „Odkrýt znovu“ = nové namontování dílků s animací
  return (
    <>
      <GameCanvas camera={{ position: [1, 21, 13], fov: 42 }} dust>
        {LAYOUT.map(({ hex, def, open }, i) => {
          const key = hexKey(hex);
          return <Tile key={`${key}-${round}`} def={def} reveal={{ from: null, delay: 0.3 + i * 0.25 }} openings={maskOf(open)} seed={key} position={tileCenter(key)} />;
        })}
        {CITIES.map((c, i) => (
          <group key={c.key} position={tileCenter(c.key as never).setY(FLOOR_Y)}>
            <group position={[-0.95, 0, -0.6]} rotation={[0, -0.5, 0]} scale={0.95}>
              <CityModel color={Object.values(palette.heroes)[i].accent} built={c.built} />
            </group>
          </group>
        ))}
        <Escort units={["mag", "skret", "strelec"]} target={ESCORT_AT} facing={0} color={palette.heroes.zar.accent} />
        <OrbitControls target={[0, 0, 0]} minDistance={3} maxDistance={30} maxPolarAngle={1.35} />
      </GameCanvas>
      <div className="panel gallery">
        <h1>Dílky</h1>
        <p className="hint">Všechny typy dílků. Louka 🍄, les 🪵, skály 🪨, dvojité dílky a velké dílky úrovně II. Rokle = zavřená hrana.
          Na třech dílcích města (prázdné, 3 budovy, plné); vpravo nahoře oddíly.</p>
        <div className="actions">
          <button className="small" onClick={() => setRound((r) => r + 1)}>Odkrýt znovu</button>
        </div>
      </div>
    </>
  );
}
