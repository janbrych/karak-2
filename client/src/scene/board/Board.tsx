/**
 * Deska ze stavu hry: dílky, skupiny příšer (se štítkem síly a kořisti), královna, města,
 * předměty na zemi a hrdinové s oddíly. Kreslí jen to, co přišlo ze serveru (`PublicGame`).
 * Animace: hrdinové chodí, poražené příšery se rozpadnou.
 */
import { Suspense, useMemo, useReducer, useRef } from "react";
import * as THREE from "three";
import { Html } from "@react-three/drei";
import {
  ITEMS, LOOT_NAMES, MONSTERS, QUEEN_NAME, RULES, TILES, armyStrength, type ArmyToken, type GameEvent, type HexKey, type LootId,
  type MonsterId, type PublicGame,
} from "@game/shared";
import { Tile } from "../Tile.tsx";
import { ItemModel } from "../ItemModel.tsx";
import { palette, tileCenter } from "../style.ts";
import { CityModel, Escort } from "./Camp.tsx";
import { FLOOR_Y } from "../tileLayout.ts";
import { heroPlace, itemSlot, moveVia, playersByTile, revealEdge } from "./layout.ts";
import { COUNTER_AFTER, IMPACT_AT, STRIKE_START, type Result } from "../combat/choreo.ts";
import type { EmoteShow } from "../../ui/Emotes.tsx";
import { DyingMonster, HeroFigure, MonsterFigure, type Cue, type Strike } from "./Figures.tsx";
import { COMBAT_REVEAL_DELAY } from "../combat/choreo.ts";

export { COMBAT_REVEAL_DELAY } from "../combat/choreo.ts";
export type EventBatch = { n: number; list: GameEvent[] };
export type Fight = { n: number; hero: string; key: HexKey; result: Result; ranged: boolean; monster: THREE.Vector3; heroAt: THREE.Vector3 };
export type BoardProps = { game: PublicGame; me: string; events?: EventBatch; emote?: EmoteShow; fight?: Fight };

const facing = (key: string) => ([...key].reduce((a, c) => a + c.charCodeAt(0), 0) % 6) * (Math.PI / 3);

/** Kde na dílku stojí skupiny příšer (1 uprostřed, 2 vedle sebe). */
export const armyOffset = (i: number, n: number): [number, number] => (n < 2 ? [0, 0] : [i === 0 ? -0.55 : 0.55, i === 0 ? 0.15 : -0.15]);

export const lootIcon = (l: LootId): string => (l in ITEMS ? ITEMS[l as keyof typeof ITEMS].icon : LOOT_NAMES[l as keyof typeof LOOT_NAMES].icon);
export const lootName = (l: LootId): string => (l in ITEMS ? ITEMS[l as keyof typeof ITEMS].name : LOOT_NAMES[l as keyof typeof LOOT_NAMES].name);

const ownerColor = (g: PublicGame, owner: string) => {
  const hero = g.players[owner]?.hero;
  return hero ? palette.heroes[hero].accent : "#cccccc";
};

type Ghost = { key: HexKey; monster: MonsterId; offset: [number, number]; delay: number };

/** Štítek nad dílkem: kdo tam je, jak silný a co nese. */
function ArmyLabel({ tokens }: { tokens: ArmyToken[] }) {
  const total = armyStrength(tokens);
  return (
    <Html position={[0, 2.35, 0]} center zIndexRange={[2, 0]} style={{ pointerEvents: "none" }}>
      <div className="army-label">
        <div className="army-total">⚔ {total}</div>
        {tokens.map((t, i) => (
          <div key={i} className="army-row">
            <span>{MONSTERS[t.m].name}</span> <b>{MONSTERS[t.m].strength}</b>
            <span className="army-loot" title={lootName(t.loot)}>{lootIcon(t.loot)}</span>
          </div>
        ))}
      </div>
    </Html>
  );
}

function QueenLabel({ guards }: { guards: number }) {
  return (
    <Html position={[0, 2.9, 0]} center zIndexRange={[2, 0]} style={{ pointerEvents: "none" }}>
      <div className="army-label queen">
        <div className="army-total">⚔ {RULES.queen.base + guards}</div>
        <div className="army-row"><span>{QUEEN_NAME}</span> <span className="army-loot">💠</span></div>
        <div className="army-row small">10 + {guards} stráží</div>
      </div>
    </Html>
  );
}

/** Malý štítek surovin dílku (co dá Sběr). */
function ResLabel({ def }: { def: keyof typeof TILES }) {
  const res = TILES[def].res;
  const icons = Object.entries(res).flatMap(([r, n]) => Array(n).fill(r === "houby" ? "🍄" : r === "drevo" ? "🪵" : "🪨"));
  if (!icons.length) return null;
  return (
    <Html position={[1.25, 0.6, 0.9]} center zIndexRange={[1, 0]} style={{ pointerEvents: "none" }}>
      <div className="res-label">{icons.join("")}</div>
    </Html>
  );
}

export function Board({ game, me, events, emote, fight }: BoardProps) {
  const [, rerender] = useReducer((x: number) => x + 1, 0);

  const known = useRef<Set<string> | null>(null);
  const reveals = useRef(new Map<string, { from: ReturnType<typeof revealEdge>; onDone: () => void }>());
  const rising = useRef(new Set<string>());
  if (known.current === null) known.current = new Set(Object.keys(game.board));
  for (const key of Object.keys(game.board)) {
    if (!known.current.has(key)) {
      known.current.add(key);
      rising.current.add(key);
      reveals.current.set(key, { from: revealEdge(game, key as HexKey), onDone: () => { rising.current.delete(key); rerender(); } });
    }
  }

  // poražené skupiny ještě dohrají rozpad
  const prevBoard = useRef(game.board);
  const ghosts = useRef(new Map<string, Ghost>());
  if (prevBoard.current !== game.board) {
    for (const [key, before] of Object.entries(prevBoard.current)) {
      const now = game.board[key as HexKey];
      if (!now || !before.armies.length || now.armies.length) continue;
      before.armies.forEach((t, i) => ghosts.current.set(`m${key}:${i}`, {
        key: key as HexKey, monster: t.m, offset: armyOffset(i, before.armies.length), delay: COMBAT_REVEAL_DELAY,
      }));
    }
    prevBoard.current = game.board;
  }

  const cues = useMemo(() => {
    const heroes = new Map<string, Cue>(), monsters = new Map<string, Cue>();
    const routes = new Map<string, { n: number; via: THREE.Vector3[] }>();
    if (!events) return { heroes, monsters, routes, combat: false };
    for (const [player, keys] of moveVia(events.list)) routes.set(player, { n: events.n, via: keys.map((k) => tileCenter(k).setY(FLOOR_Y)) });
    for (const e of events.list) {
      if (e.type !== "combat") continue;
      heroes.set(e.player, { n: events.n, clip: "attack", delay: STRIKE_START + 0.04 });
      monsters.set(e.target, { n: events.n, clip: "attack", delay: e.result === "loss" ? STRIKE_START + IMPACT_AT + COUNTER_AFTER - 0.22 : STRIKE_START });
    }
    return { heroes, monsters, routes, combat: events.list.some((e) => e.type === "combat") };
  }, [events]);

  const byTile = useMemo(() => playersByTile(game), [game]);
  const strikes = useMemo(() => {
    if (!fight) return null;
    const base = { n: fight.n, result: fight.result, ranged: fight.ranged };
    return {
      hero: { ...base, foe: fight.monster } as Strike,
      monster: { ...base, foe: fight.heroAt.clone().sub(fight.monster) } as Strike,
    };
  }, [fight]);
  const removeGhost = (id: string) => { ghosts.current.delete(id); rerender(); };
  const cities = useMemo(() => new Map(Object.values(game.players).filter((p) => p.city).map((p) => [p.city!, p])), [game.players]);

  return (
    <group>
      {Object.entries(game.board).map(([key, t]) => {
        const reveal = reveals.current.get(key);
        const k = key as HexKey;
        const city = cities.get(k);
        return (
          <group key={key} position={tileCenter(k)}>
            <Tile def={t.def} openings={t.openings} seed={key} reveal={reveal} />
            {!rising.current.has(key) && (
              <Suspense fallback={null}>
                <group position={[0, FLOOR_Y, 0]}>
                  {t.armies.map((a, i) => {
                    const [x, z] = armyOffset(i, t.armies.length);
                    return (
                      <group key={i} position={[x, 0, z]} scale={t.armies.length > 1 ? 0.85 : 1}>
                        <MonsterFigure id={a.m} rotation={facing(key) + i} cue={cues.monsters.get(k)} strike={fight?.key === k ? strikes?.monster : undefined} />
                      </group>
                    );
                  })}
                  {game.queen.pos === k && (
                    <group position={[0, 0, 0.35]}><MonsterFigure id="queen" rotation={Math.PI} cue={cues.monsters.get(k)} strike={fight?.key === k ? strikes?.monster : undefined} /></group>
                  )}
                  {city && (
                    <group position={[-0.95, 0, -0.6]} rotation={[0, -0.5, 0]} scale={0.95}>
                      <CityModel color={ownerColor(game, city.id)} built={city.built} />
                    </group>
                  )}
                  {t.items.map((item, i) => {
                    const s = itemSlot(i);
                    return <ItemModel key={`${item}-${i}`} id={item} position={[s.x, 0, s.z]} scale={0.85} />;
                  })}
                </group>
                {t.armies.length > 0 && <ArmyLabel tokens={t.armies} />}
                {game.queen.pos === k && <QueenLabel guards={game.queen.guards} />}
                {!t.armies.length && game.queen.pos !== k && <ResLabel def={t.def} />}
              </Suspense>
            )}
          </group>
        );
      })}

      {[...ghosts.current.entries()].map(([id, g]) => (
        <group key={id} position={tileCenter(g.key).add(new THREE.Vector3(g.offset[0], FLOOR_Y, g.offset[1]))}>
          <Suspense fallback={null}>
            <DyingMonster id={g.monster} rotation={facing(g.key)} delay={g.delay} strike={fight?.key === g.key ? strikes?.monster : undefined} onGone={() => removeGhost(id)} />
          </Suspense>
        </group>
      ))}

      {game.order.map((id) => {
        const p = game.players[id];
        if (!p.hero) return null;
        const s = heroPlace(game, id, byTile);
        const target = tileCenter(p.pos).add(new THREE.Vector3(s.x, FLOOR_Y, s.z));
        const face = s.x === 0 && s.z === 0 ? 0 : Math.atan2(s.x, s.z);
        return (
          <Suspense key={id} fallback={null}>
            <HeroFigure hero={p.hero} target={target} facing={face} hp={p.hp} falls={p.stats.outs}
              cue={cues.heroes.get(id)} route={cues.routes.get(id)} scale={id === me ? 1.06 : 1} mine={id === me}
              strike={fight?.hero === id ? strikes?.hero : undefined}
              fame={p.vp} floatDelay={cues.combat ? COMBAT_REVEAL_DELAY + COUNTER_AFTER : 0}
              emote={emote?.player === id ? emote : undefined} />
            {p.units.length > 0 && <Escort units={p.units} target={target} facing={face} color={palette.heroes[p.hero].accent} />}
          </Suspense>
        );
      })}
    </group>
  );
}
