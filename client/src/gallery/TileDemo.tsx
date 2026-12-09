/**
 * Ukázka dlaždic (`?dlazdice`) – všech 14 typů na herní mřížce, přepínač zamoření.
 * Slouží ke kontrole kroků 4.8–4.10 před napojením na skutečnou hru (větev 5).
 */
import { useState } from "react";
import { OrbitControls } from "@react-three/drei";
import { hexKey, maskOf, TILES, type Edge, type Hex, type TileDefId } from "@game/shared";
import { GameCanvas } from "../scene/GameCanvas.tsx";
import { Tile } from "../scene/Tile.tsx";
import { palette, tileCenter } from "../scene/style.ts";
import { FLOOR_Y } from "../scene/tileLayout.ts";
import { BUILDING_AT, BUILDING_SCALE, BuildingModel, Escort, StockPips } from "../scene/board/Camp.tsx";
import * as THREE from "three";

/** Stavby a zásoby (pravidla 15) – na stejném místě jako ve hře. */
const CAMP: { key: string; building?: "tabor" | "kovarna" | "kasarna"; stock?: number; def?: "haj" | "potok" }[] = [
  { key: "0,-1", building: "tabor" },
  { key: "-1,0", building: "kasarna" },
  { key: "1,0", building: "kovarna" },
  { key: "-1,-1", stock: 4, def: "haj" },
  { key: "2,0", stock: 3, def: "potok" },
];
const ESCORT_AT = tileCenter("1,-1" as never).setY(FLOOR_Y).add(new THREE.Vector3(0.6, 0, 0.5));

/** Rozložení: Brána uprostřed, kolem ní ostatní typy (otevřené hrany míří k sousedům). */
const LAYOUT: { hex: Hex; def: TileDefId; open: Edge[] }[] = [
  { hex: { q: 0, r: 0 }, def: "brana", open: [0, 1, 2, 3, 4, 5] },
  { hex: { q: 0, r: -1 }, def: "chodba", open: [0, 3] },
  { hex: { q: 1, r: -1 }, def: "doupe", open: [4, 1] },
  { hex: { q: 1, r: 0 }, def: "rozcesti", open: [5, 1, 3] },
  { hex: { q: 0, r: 1 }, def: "svatyne", open: [0, 2, 4] },
  { hex: { q: -1, r: 1 }, def: "pokladnice", open: [1] },
  { hex: { q: -1, r: 0 }, def: "sin", open: [2, 3, 5, 0] },
  { hex: { q: 0, r: -2 }, def: "koren", open: [3, 0] },
  { hex: { q: 2, r: -1 }, def: "straznice", open: [5, 2] },
  { hex: { q: -2, r: 1 }, def: "zamoreny", open: [2, 4, 0] },
  { hex: { q: 1, r: 1 }, def: "srdce", open: [5] },
  { hex: { q: -1, r: -1 }, def: "haj", open: [2, 4, 0] },
  { hex: { q: 2, r: 0 }, def: "potok", open: [4, 1] },
  { hex: { q: -2, r: 2 }, def: "haj", open: [1, 3] },
  { hex: { q: 1, r: -2 }, def: "prusmyk", open: [4, 5] },
  { hex: { q: -1, r: 2 }, def: "prusmyk", open: [0, 2, 5] },
];

export function TileDemo() {
  const [infected, setInfected] = useState(false);
  const [round, setRound] = useState(0); // každé „Odkrýt znovu“ = nové namontování dlaždic s animací
  return (
    <>
      <GameCanvas camera={{ position: [1, 21, 13], fov: 42 }} dust>
        {LAYOUT.map(({ hex, def, open }, i) => {
          const key = hexKey(hex);
          return <Tile key={`${key}-${round}`} def={def} reveal={{ from: open[0] === undefined ? null : open[0], delay: 0.3 + i * 0.35 }} openings={maskOf(open)} seed={key} position={tileCenter(key)}
            infected={def === "zamoreny" || (infected && hex.q < 0 && !TILES[def].safe)} />;
        })}
        {CAMP.map((c, i) => (
          <group key={c.key} position={tileCenter(c.key as never).setY(FLOOR_Y)}>
            {c.building && (
              <group position={BUILDING_AT} rotation={[0, -0.5, 0]} scale={BUILDING_SCALE}>
                <BuildingModel kind={c.building} color={Object.values(palette.heroes)[i].accent} />
              </group>
            )}
            {c.stock && c.def && <StockPips count={c.stock} kind={c.def} />}
          </group>
        ))}
        <Escort units={["golem", "skret"]} target={ESCORT_AT} facing={0} color={palette.heroes.zar.accent} />
        <OrbitControls target={[0, 0, 0]} minDistance={3} maxDistance={30} maxPolarAngle={1.35} />
      </GameCanvas>
      <div className="panel gallery">
        <h1>Dlaždice</h1>
        <p className="hint">Všech 14 typů, postupně se odkrývají. Na Chodbě Tábor, v Síni Kasárna, na Rozcestí Kovárna, na háji a potoce zásoby; uprostřed družina. Zavřené hrany jsou skály (v místnostech zdi), otevřené průchody; mimo stezku hory se štíty.</p>
        <div className="actions">
          <button className="small" onClick={() => setRound((r) => r + 1)}>Odkrýt znovu</button>
          <button className="secondary small" onClick={() => setInfected((v) => !v)}>
            {infected ? "Vyčistit spory" : "Zamořit západ"}
          </button>
        </div>
      </div>
    </>
  );
}
