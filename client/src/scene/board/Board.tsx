/**
 * Deska ze stavu hry (krok 5.3): dlaždice, příšery, královna, truhly, předměty a hrdinové.
 * Kreslí jen to, co přišlo ze serveru (`PublicGame`); nic nevymýšlí.
 */
import { Suspense, useMemo, useRef } from "react";
import type { HexKey, PublicGame } from "@game/shared";
import { Tile } from "../Tile.tsx";
import { Model } from "../Model.tsx";
import { ItemModel } from "../ItemModel.tsx";
import { tileCenter } from "../style.ts";
import { FLOOR_Y } from "../tileLayout.ts";
import { entryEdge, heroSlot, itemSlot, playersByTile } from "./layout.ts";

export type BoardProps = { game: PublicGame; me: string };

/** Natočení podle klíče pole – příšery a truhly nestojí všechny stejně. */
const facing = (key: string) => ([...key].reduce((a, c) => a + c.charCodeAt(0), 0) % 6) * (Math.PI / 3);

export function Board({ game, me }: BoardProps) {
  // dlaždice, které byly na desce při prvním vykreslení, se neodkrývají znovu
  const known = useRef<Set<string> | null>(null);
  const reveals = useRef(new Map<string, ReturnType<typeof entryEdge>>());
  if (known.current === null) known.current = new Set(Object.keys(game.board));
  for (const key of Object.keys(game.board)) {
    if (!known.current.has(key)) {
      known.current.add(key);
      reveals.current.set(key, entryEdge(key as HexKey, game.turn?.cameFrom ?? null));
    }
  }

  const byTile = useMemo(() => playersByTile(game), [game]);

  return (
    <group>
      {Object.entries(game.board).map(([key, t]) => {
        const center = tileCenter(key as HexKey);
        const reveal = reveals.current.has(key) ? { from: reveals.current.get(key)! } : undefined;
        const centerTaken = !!t.monster || t.chest || game.queen.pos === key;
        return (
          <group key={key} position={center}>
            <Tile def={t.def} openings={t.openings} seed={key} infected={t.infected} reveal={reveal} />
            <Suspense fallback={null}>
              {t.monster && t.monster !== "queen" && (
                <Model id={t.monster} animation="idle" position={[0, FLOOR_Y, 0]} rotation={[0, facing(key), 0]} />
              )}
              {game.queen.pos === key && <Model id="queen" animation="idle" position={[0, FLOOR_Y, 0.35]} rotation={[0, Math.PI, 0]} />}
              {t.chest && !t.monster && <Model id="truhla" position={[0, FLOOR_Y, 0]} rotation={[0, facing(key), 0]} />}
              {t.items.map((item, i) => {
                const s = itemSlot(i);
                return <ItemModel key={`${item}-${i}`} id={item} position={[s.x, FLOOR_Y, s.z]} scale={0.85} />;
              })}
              {(byTile.get(key as HexKey) ?? []).map((id, i, all) => {
                const p = game.players[id];
                if (!p.hero) return null;
                const s = heroSlot(i, all.length, centerTaken);
                return <Model key={id} id={p.hero} animation="idle" position={[s.x, FLOOR_Y, s.z]}
                  rotation={[0, Math.atan2(-s.x, -s.z) + (s.x === 0 && s.z === 0 ? Math.PI : 0), 0]}
                  scale={id === me ? 1.05 : 1} />;
              })}
            </Suspense>
          </group>
        );
      })}
    </group>
  );
}
