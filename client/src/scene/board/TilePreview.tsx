/**
 * Pokládání dílku: tažený dílek se ukáže na místě, kam hrdina vyrazil. ⟲ ⟳ ho natočí
 * (jen tak, aby měl volnou hranu zpátky), „Položit“ potvrdí – hrdina vstoupí a hned bojuje.
 */
import { useEffect, useState } from "react";
import { Html } from "@react-three/drei";
import { opposite, rotateMask, TILES, armiesOnTile, type Action, type PendingChoice } from "@game/shared";
import { Tile } from "../Tile.tsx";
import { tileCenter } from "../style.ts";

type Placing = Extract<PendingChoice, { kind: "rotateTile" }>;

export function TilePreview({ pending, mine, onAction }: { pending: Placing; mine: boolean; onAction: (a: Action) => void }) {
  const [rotIndex, setRotIndex] = useState(0);
  useEffect(() => { setRotIndex(0); }, [pending.pos]);
  const card = pending.card;
  const rotations = pending.allowedRotations;
  const rotation = rotations[rotIndex % rotations.length] ?? 0;
  const openings = rotateMask(card.pattern, rotation);
  const def = TILES[card.def];
  const n = armiesOnTile(card.def);
  return (
    <group position={tileCenter(pending.pos)}>
      <Tile key={`${card.def}-${rotation}`} def={card.def} openings={openings} seed={pending.pos} reveal={{ from: opposite(pending.edge) }} />
      {mine && (
        <Html position={[0, 2.2, 0]} center zIndexRange={[20, 10]}>
          <div className="target-menu place">
            <p className="place-title">
              <b>{def.name}</b>{card.def === "srdce" ? " – tady sídlí královna!" : n === 2 ? " – vylezou 2 skupiny příšer!" : " – vyleze skupina příšer!"}
            </p>
            <div className="row">
              <button className="secondary small" disabled={rotations.length < 2} title="Otočit doleva"
                onClick={() => setRotIndex((r) => (r + rotations.length - 1) % rotations.length)}>⟲</button>
              <button className="small" onClick={() => onAction({ type: "rotateTile", rotation })}>Položit a vstoupit</button>
              <button className="secondary small" disabled={rotations.length < 2} title="Otočit doprava"
                onClick={() => setRotIndex((r) => (r + 1) % rotations.length)}>⟳</button>
            </div>
          </div>
        </Html>
      )}
    </group>
  );
}
