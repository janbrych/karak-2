/**
 * Pokládání dlaždice (krok 5.5): náhled tažené dlaždice na novém místě, šipky natočí,
 * „Položit“ potvrdí. Kamenec nejdřív vybírá ze dvou dlaždic.
 */
import { useEffect, useState } from "react";
import { Html } from "@react-three/drei";
import { allowedRotations, opposite, rotateMask, TILES, type Action, type PendingChoice } from "@game/shared";
import { Tile } from "../Tile.tsx";
import { tileCenter } from "../style.ts";

type Placing = Extract<PendingChoice, { kind: "rotateTile" | "chooseTile" }>;

export function TilePreview({ pending, mine, onAction }: { pending: Placing; mine: boolean; onAction: (a: Action) => void }) {
  const [choice, setChoice] = useState<0 | 1>(0);
  const [rotIndex, setRotIndex] = useState(0);
  useEffect(() => { setRotIndex(0); setChoice(0); }, [pending.pos, pending.kind]);

  const card = pending.kind === "rotateTile" ? pending.card : pending.cards[choice];
  const rotations = pending.kind === "rotateTile" ? pending.allowedRotations : allowedRotations(card, pending.edge);
  const rotation = rotations[rotIndex % rotations.length] ?? 0;
  const openings = rotateMask(card.pattern, rotation);

  return (
    <group position={tileCenter(pending.pos)}>
      <Tile key={`${card.def}-${rotation}`} def={card.def} openings={openings} seed={pending.pos}
        reveal={{ from: opposite(pending.edge) }} />
      {mine && (
        <Html position={[0, 2.2, 0]} center zIndexRange={[20, 10]}>
          <div className="target-menu place">
            {pending.kind === "chooseTile" && (
              <div className="row">
                {pending.cards.map((c, i) => (
                  <button key={i} className={i === choice ? "small" : "secondary small"} onClick={() => setChoice(i as 0 | 1)}>
                    {TILES[c.def].name}
                  </button>
                ))}
              </div>
            )}
            <div className="row">
              <button className="secondary small" disabled={rotations.length < 2} title="Otočit doleva"
                onClick={() => setRotIndex((r) => (r + rotations.length - 1) % rotations.length)}>⟲</button>
              <button className="small" onClick={() => onAction(pending.kind === "chooseTile"
                ? { type: "chooseTile", index: choice }
                : { type: "rotateTile", rotation })}>
                {pending.kind === "chooseTile" ? `Vybrat ${TILES[card.def].name}` : `Položit ${TILES[card.def].name}`}
              </button>
              <button className="secondary small" disabled={rotations.length < 2} title="Otočit doprava"
                onClick={() => setRotIndex((r) => (r + 1) % rotations.length)}>⟳</button>
            </div>
          </div>
        </Html>
      )}
    </group>
  );
}
