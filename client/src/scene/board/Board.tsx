/**
 * Deska ze stavu hry (krok 5.3): dlaždice, příšery, královna, truhly, předměty a hrdinové.
 * Kreslí jen to, co přišlo ze serveru (`PublicGame`); nic nevymýšlí.
 * Animace (krok 5.4): hrdinové chodí, poražené příšery se rozpadnou, truhly se otevřou.
 */
import { Suspense, useMemo, useReducer, useRef } from "react";
import * as THREE from "three";
import type { GameEvent, HexKey, MonsterId, PublicGame } from "@game/shared";
import { Tile } from "../Tile.tsx";
import { Model } from "../Model.tsx";
import { ItemModel } from "../ItemModel.tsx";
import { palette, tileCenter } from "../style.ts";
import { BUILDING_AT, BUILDING_SCALE, BuildingModel, Escort, StockPips } from "./Camp.tsx";
import { FLOOR_Y } from "../tileLayout.ts";
import { heroPlace, itemSlot, moveVia, playersByTile, revealEdge } from "./layout.ts";
import { COUNTER_AFTER, IMPACT_AT, STRIKE_START, type Result } from "../combat/choreo.ts";
import type { EmoteShow } from "../../ui/Emotes.tsx";
import { DyingMonster, HeroFigure, MonsterFigure, OpeningChest, type Cue, type Strike } from "./Figures.tsx";

export type EventBatch = { n: number; list: GameEvent[] };
/** Souboj k sehrání (vylepšení grafiky): kdo, kde, jak dopadl; `monster`/`hero` = polohy ve světě. */
export type Fight = { n: number; hero: string; key: HexKey; result: Result; ranged: boolean; monster: THREE.Vector3; heroAt: THREE.Vector3 };
export type BoardProps = { game: PublicGame; me: string; events?: EventBatch; emote?: EmoteShow; fight?: Fight };

/** Natočení podle klíče pole – příšery a truhly nestojí všechny stejně. */
const facing = (key: string) => ([...key].reduce((a, c) => a + c.charCodeAt(0), 0) % 6) * (Math.PI / 3);

/** Jak dlouho čekat s rozpadem příšery, když se v souboji házelo (kostky, krok 5.9). */
export { COMBAT_REVEAL_DELAY } from "../combat/choreo.ts";
import { COMBAT_REVEAL_DELAY } from "../combat/choreo.ts";

const ownerColor = (g: PublicGame, owner: string) => {
  const hero = g.players[owner]?.hero;
  return hero ? palette.heroes[hero].accent : "#cccccc";
};

type Ghost = { key: HexKey; monster?: MonsterId; chest?: boolean; delay: number };

export function Board({ game, me, events, emote, fight }: BoardProps) {
  const [, rerender] = useReducer((x: number) => x + 1, 0);

  // dlaždice, které byly na desce při prvním vykreslení, se neodkrývají znovu
  const known = useRef<Set<string> | null>(null);
  // odkrytí: objekt se vytvoří jednou na dlaždici (stejná identita → animace neběží znovu);
  // obsah dlaždice (příšera, truhla, předměty) se ukáže až po dojetí sloupků
  const reveals = useRef(new Map<string, { from: ReturnType<typeof revealEdge>; onDone: () => void }>());
  const rising = useRef(new Set<string>());
  if (known.current === null) known.current = new Set(Object.keys(game.board));
  for (const key of Object.keys(game.board)) {
    if (!known.current.has(key)) {
      known.current.add(key);
      rising.current.add(key);
      reveals.current.set(key, {
        from: revealEdge(game, key as HexKey),
        onDone: () => { rising.current.delete(key); rerender(); },
      });
    }
  }

  // „duchové“: příšera / truhla, která ze stavu zmizela, ještě dohraje rozpad / otevření
  const prevBoard = useRef(game.board);
  const ghosts = useRef(new Map<string, Ghost>());
  if (prevBoard.current !== game.board) {
    for (const [key, before] of Object.entries(prevBoard.current)) {
      const now = game.board[key as HexKey];
      if (!now) continue;
      if (before.monster && before.monster !== "queen" && !now.monster)
        // příšera mizí jen po souboji → rozpad počká, až dopadnou kostky
        ghosts.current.set(`m${key}`, { key: key as HexKey, monster: before.monster, delay: COMBAT_REVEAL_DELAY });
      if (before.chest && !now.chest) ghosts.current.set(`c${key}`, { key: key as HexKey, chest: true, delay: 0 });
    }
    prevBoard.current = game.board;
  }

  // povely k animaci z událostí (souboj → útok hrdiny i příšery; pohyb o víc polí → cesta po dlaždicích)
  const cues = useMemo(() => {
    const heroes = new Map<string, Cue>(), monsters = new Map<string, Cue>();
    const routes = new Map<string, { n: number; via: THREE.Vector3[] }>();
    if (!events) return { heroes, monsters, routes, combat: false };
    for (const [player, keys] of moveVia(events.list)) {
      routes.set(player, { n: events.n, via: keys.map((k) => tileCenter(k).setY(FLOOR_Y)) });
    }
    for (const e of events.list) {
      if (e.type !== "combat") continue;
      // máchnutí zbraní se sejde s výpadem; příšera útočí při protiúderu (prohra), jinak spolu s hrdinou
      heroes.set(e.player, { n: events.n, clip: "attack", delay: STRIKE_START + 0.04 });
      monsters.set(e.target, { n: events.n, clip: "attack", delay: e.result === "loss" ? STRIKE_START + IMPACT_AT + COUNTER_AFTER - 0.22 : STRIKE_START });
    }
    const combat = events.list.some((e) => e.type === "combat");
    return { heroes, monsters, routes, combat };
  }, [events]);

  const byTile = useMemo(() => playersByTile(game), [game]);
  // výpady v souboji: hrdina míří na příšeru, příšera na hrdinu
  const strikes = useMemo(() => {
    if (!fight) return null;
    const base = { n: fight.n, result: fight.result, ranged: fight.ranged };
    return {
      hero: { ...base, foe: fight.monster } as Strike,
      monster: { ...base, foe: fight.heroAt.clone().sub(fight.monster) } as Strike,
    };
  }, [fight]);
  const removeGhost = (id: string) => {
    ghosts.current.delete(id);
    rerender();
  };

  return (
    <group>
      {Object.entries(game.board).map(([key, t]) => {
        const reveal = reveals.current.get(key);
        if (rising.current.has(key)) {
          return (
            <group key={key} position={tileCenter(key as HexKey)}>
              <Tile def={t.def} openings={t.openings} seed={key} infected={t.infected} reveal={reveal} />
            </group>
          );
        }
        return (
          <group key={key} position={tileCenter(key as HexKey)}>
            <Tile def={t.def} openings={t.openings} seed={key} infected={t.infected} reveal={reveal} />
            <Suspense fallback={null}>
              <group position={[0, FLOOR_Y, 0]}>
                {t.monster && t.monster !== "queen" && (
                  <MonsterFigure id={t.monster} rotation={facing(key)} cue={cues.monsters.get(key)} strike={fight?.key === key ? strikes?.monster : undefined} />
                )}
                {game.queen.pos === key && (
                  <group position={[0, 0, 0.35]}><MonsterFigure id="queen" rotation={Math.PI} cue={cues.monsters.get(key)} strike={fight?.key === key ? strikes?.monster : undefined} /></group>
                )}
                {t.chest && !t.monster && <Model id="truhla" rotation={[0, facing(key), 0]} />}
                {t.building && (
                  <group position={BUILDING_AT} rotation={[0, -0.5, 0]} scale={BUILDING_SCALE}>
                    <BuildingModel kind={t.building.kind} color={ownerColor(game, t.building.owner)} />
                  </group>
                )}
                {t.stock > 0 && (t.def === "haj" || t.def === "potok") && <StockPips count={t.stock} kind={t.def} />}
                {t.items.map((item, i) => {
                  const s = itemSlot(i);
                  return <ItemModel key={`${item}-${i}`} id={item} position={[s.x, 0, s.z]} scale={0.85} />;
                })}
              </group>
            </Suspense>
          </group>
        );
      })}

      {[...ghosts.current.entries()].map(([id, g]) => (
        <group key={id} position={tileCenter(g.key).setY(FLOOR_Y)}>
          <Suspense fallback={null}>
            {g.monster && <DyingMonster id={g.monster} rotation={facing(g.key)} delay={g.delay} strike={fight?.key === g.key ? strikes?.monster : undefined} onGone={() => removeGhost(id)} />}
            {g.chest && <OpeningChest rotation={facing(g.key)} onGone={() => removeGhost(id)} />}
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
            <HeroFigure hero={p.hero} target={target} facing={face} hp={p.hp} falls={p.stats.falls}
              cue={cues.heroes.get(id)} route={cues.routes.get(id)} scale={id === me ? 1.06 : 1} mine={id === me}
              strike={fight?.hero === id ? strikes?.hero : undefined}
              fame={Object.values(p.fame).reduce((a, b) => a + b, 0)} poison={p.poison} floatDelay={cues.combat ? COMBAT_REVEAL_DELAY + COUNTER_AFTER : 0}
              emote={emote?.player === id ? emote : undefined} />
            {p.units.length > 0 && <Escort units={p.units} target={target} facing={face} color={palette.heroes[p.hero].accent} />}
          </Suspense>
        );
      })}
    </group>
  );
}
