/**
 * Pokládání dlaždice z kupky (pravidla v2): modrá místa kolem desky = kam jde položit.
 * Klik na místo tam ukáže náhled, ⟲ ⟳ ho otočí do libovolné polohy (potvrdit jde jen takovou,
 * kde aspoň jeden průchod navazuje), „Položit“ pošle akci. Kamenec vybírá ze dvou v panelu kupek.
 */
import { useEffect, useMemo, useState } from "react";
import { Html } from "@react-three/drei";
import {
  TILES, distinctRotations, placementScore, rotateMask,
  type Action, type GameState, type HexKey, type PendingChoice, type PublicGame,
} from "@game/shared";
import { Tile } from "../Tile.tsx";
import { tileCenter } from "../style.ts";
import { Targets } from "./Targets.tsx";
import type { Target } from "./layout.ts";

type Placing = Extract<PendingChoice, { kind: "placeTile" }>;

export function TilePreview({ pending, game, legal, mine, onAction }: {
  pending: Placing; game: PublicGame; legal: readonly Action[]; mine: boolean; onAction: (a: Action) => void;
}) {
  const card = pending.card;
  // povolená natočení podle místa (ze serveru – stejná pravidla jako v shared)
  const spots = useMemo(() => {
    const m = new Map<HexKey, Set<number>>();
    for (const a of legal) if (a.type === "placeTile") m.set(a.at, (m.get(a.at) ?? new Set()).add(a.rotation));
    return m;
  }, [legal]);
  const rots = useMemo(() => distinctRotations(card), [card]);
  const board = game.board as GameState["board"];
  // výchozí místo: nejlepší podle stejného skóre jako bot
  const best = useMemo(() => {
    let out: { at: HexKey; rot: number; score: number } | null = null;
    for (const [at, set] of spots) for (const rot of set) {
      const score = placementScore(board, at, card, rot);
      if (!out || score > out.score) out = { at, rot, score };
    }
    return out;
  }, [spots, card, board]);

  const [at, setAt] = useState<HexKey | null>(null);
  const [rot, setRot] = useState(0);
  useEffect(() => { setAt(best?.at ?? null); setRot(best?.rot ?? 0); }, [pending.card, best?.at]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!mine || !at) return null;
  const shape = rotateMask(card.pattern, rot);
  const allowed = [...(spots.get(at) ?? [])];
  const valid = allowed.some((r) => rotateMask(card.pattern, r) === shape);
  const turn = (dir: 1 | -1) => {
    const i = rots.indexOf(rot);
    setRot(rots[(i + dir + rots.length) % rots.length] ?? 0);
  };
  const pick = (key: HexKey) => {
    setAt(key);
    const set = spots.get(key);
    if (set && ![...set].some((r) => rotateMask(card.pattern, r) === shape)) setRot([...set][0]);
  };

  const others = new Map<HexKey, Target[]>();
  for (const [key, set] of spots) {
    if (key === at) continue;
    others.set(key, [{ key, kind: "explore", action: { type: "placeTile", at: key, rotation: [...set][0] } }]);
  }

  return (
    <>
      <Targets targets={others} game={game} onAction={(a) => a.type === "placeTile" && pick(a.at)} />
      <group position={tileCenter(at)}>
        <group position={[0, valid ? 0 : 0.25, 0]}>
          <Tile key={`${card.def}-${rot}-${at}`} def={card.def} openings={shape} seed={at} />
        </group>
        <Html position={[0, 2.4, 0]} center zIndexRange={[20, 10]}>
          <div className="target-menu place">
            <div className="row">
              <button className="secondary small" title="Otočit doleva" onClick={() => turn(-1)}>⟲</button>
              <button className="small" disabled={!valid} onClick={() => onAction({ type: "placeTile", at, rotation: rot })}>
                {valid ? `Položit ${TILES[card.def].name}` : "Nenavazuje – otoč"}
              </button>
              <button className="secondary small" title="Otočit doprava" onClick={() => turn(1)}>⟳</button>
            </div>
          </div>
        </Html>
      </group>
    </>
  );
}
