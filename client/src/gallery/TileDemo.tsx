/**
 * Ukázka dlaždic (`?dlazdice`) – všech 11 typů na herní mřížce, přepínač zamoření.
 * Slouží ke kontrole kroků 4.8–4.10 před napojením na skutečnou hru (větev 5).
 */
import { useState } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { hexKey, maskOf, TILES, type Edge, type Hex, type TileDefId } from "@game/shared";
import { Atmosphere } from "../scene/Lights.tsx";
import { Bloom, EFFECTS_ON } from "../scene/effects/Bloom.tsx";
import { Dust } from "../scene/effects/Spores.tsx";
import { Tile } from "../scene/Tile.tsx";
import { tileCenter } from "../scene/style.ts";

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
];

export function TileDemo() {
  const [infected, setInfected] = useState(false);
  const [round, setRound] = useState(0); // každé „Odkrýt znovu“ = nové namontování dlaždic s animací
  return (
    <>
      <Canvas shadows camera={{ position: [1, 21, 13], fov: 42 }}>
        <Atmosphere />
        {EFFECTS_ON && <Bloom />}
        <Dust />
        {LAYOUT.map(({ hex, def, open }, i) => {
          const key = hexKey(hex);
          return <Tile key={`${key}-${round}`} def={def} reveal={{ from: open[0] === undefined ? null : open[0], delay: 0.3 + i * 0.35 }} openings={maskOf(open)} seed={key} position={tileCenter(key)}
            infected={def === "zamoreny" || (infected && hex.q < 0 && !TILES[def].safe)} />;
        })}
        <OrbitControls target={[0, 0, 0]} minDistance={3} maxDistance={30} maxPolarAngle={1.35} />
      </Canvas>
      <div className="panel gallery">
        <h1>Dlaždice</h1>
        <p className="hint">Všech 11 typů, postupně se odkrývají. Zavřené hrany jsou zdi, otevřené průchody; v chodbách leží mimo cestu kamení.</p>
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
