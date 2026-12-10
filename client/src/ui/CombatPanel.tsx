/**
 * Bitva v UI: před hodem – proti komu, síla, výběr oddílů, šance na výhru;
 * po hodu – kostky (meče ⚔ a lebky 💀), jiskra / přehoz / vyhodnotit;
 * výsledek (všem hráčům) – kostky, útok vs. síla, ztráty a kořist.
 */
import { useEffect, useMemo, useState } from "react";
import {
  HERO_FACES, HEROES, MONSTERS, QUEEN_NAME, RULES, UNITS, enemyStrength, jiskraBonus, weaponBonus, winChance,
  type Action, type DieRoll, type Face, type GameEvent, type GameState, type LootId, type PublicGame, type UnitId,
} from "@game/shared";
import { actionLabel, lootText } from "./text.ts";
import { portrait } from "./Hud.tsx";
import { MONSTER_MODEL } from "../scene/modelMap.ts";
import type { EventBatch } from "../scene/board/Board.tsx";
import { COMBAT_REVEAL_DELAY } from "../scene/board/Board.tsx";

type CombatEvent = Extract<GameEvent, { type: "combat" }>;

const faceOf = (unit: UnitId | "hero", face: number): Face => (unit === "hero" ? HERO_FACES : UNITS[unit].faces)[face];

/** Jedna kostka: meče a lebky, nahoře kdo hází. */
export function Die({ unit, s, k, hero, rolling = false, delay = 0 }: {
  unit: UnitId | "hero"; s: number; k: number; hero?: string; rolling?: boolean; delay?: number;
}) {
  return (
    <span className={`die${unit === "hero" ? " hero" : ""}${k > 0 ? " skull" : ""}${rolling ? " rolling" : ""}`}
      style={{ animationDelay: `${delay}s` }}
      title={`${unit === "hero" ? "Kostka hrdiny" : UNITS[unit].name}: ${s} ⚔${k ? `, ${k} 💀` : ""}`}>
      <span className="die-who">{unit === "hero" ? (hero ? "🧙" : "★") : UNITS[unit].icon}</span>
      <span className="die-face">
        {s > 0 && <span className="sw">{"⚔️".repeat(s)}</span>}
        {k > 0 && <span className="sk">{"💀".repeat(k)}</span>}
        {s === 0 && k === 0 && <span className="blank">–</span>}
      </span>
    </span>
  );
}

function enemyOf(game: PublicGame, target: string): { name: string; img: string; loot: LootId[] } {
  if (game.queen.pos === target) return { name: `${QUEEN_NAME} + ${game.queen.guards} stráží`, img: "queen", loot: ["jantar2"] };
  const tokens = game.board[target as keyof typeof game.board]?.armies ?? [];
  return {
    name: tokens.map((t) => `${MONSTERS[t.m].name} (${MONSTERS[t.m].strength})`).join(" + "),
    img: tokens[0]?.m ?? "kostlivci",
    loot: tokens.map((t) => t.loot),
  };
}

export function CombatPanel({ game, me, legal, events, onAction }: {
  game: PublicGame; me: string; legal: Action[]; events?: EventBatch; onAction: (a: Action) => void;
}) {
  const result = useCombatResult(events);
  const pend = game.turn?.pending;
  const fighter = game.turn ? game.players[game.turn.player] : null;
  const [pick, setPick] = useState<number[] | null>(null);
  const target = pend?.kind === "combat" ? pend.target : null;
  useEffect(() => setPick(null), [target]);

  const chosen = useMemo(() => (fighter ? pick ?? fighter.units.map((_, i) => i) : []), [pick, fighter]);

  if (pend?.kind === "combat" && fighter) {
    const strength = enemyStrength(game as unknown as GameState, pend.target);
    const enemy = enemyOf(game, pend.target);
    const mine = game.turn!.player === me;
    const bonus = weaponBonus(fighter) + pend.jiskry * jiskraBonus(fighter);
    const toggle = (i: number) => setPick(chosen.includes(i) ? chosen.filter((x) => x !== i) : [...chosen, i].sort((a, b) => a - b));
    const before = pend.stage === "before";
    const chance = Math.round(winChance(fighter, chosen.map((i) => fighter.units[i]), strength, pend.jiskry) * 100);
    const rolled = pend.dice.map((d) => ({ ...d, ...faceOf(d.unit, d.face) }));
    const swords = rolled.reduce((s, d) => s + d.s, 0);
    const after = legal.filter((a) => a.type === "combatSpell" || a.type === "combatReroll" || a.type === "combatFinish");
    return (
      <div className="panel combat-panel" data-testid="combat">
        <div className="vs">
          <div className="side">
            {fighter.hero && <img className="portrait big" src={portrait(fighter.hero)} alt="" />}
            <b>{fighter.name}</b>
            <span className="muted">{fighter.hero ? HEROES[fighter.hero].name : ""}</span>
            {bonus > 0 && <span className="num">zbraně a kouzla +{bonus}</span>}
          </div>
          <span className="vs-x">⚔</span>
          <div className="side">
            <img className="portrait big" src={portrait(MONSTER_MODEL[enemy.img as keyof typeof MONSTER_MODEL])} alt="" />
            <b>{enemy.name}</b>
            <span className="num">síla {strength}</span>
            <span className="muted">kořist: {enemy.loot.map(lootText).join(", ")}</span>
          </div>
        </div>

        {before ? (
          <>
            {fighter.units.length > 0 && (
              <div className="unit-pick">
                <span className="label">Kdo hází s tebou {mine ? "(klikni = vyřadit)" : ""}</span>
                <div className="row wrap">
                  {fighter.units.map((u, i) => (
                    <button key={i} className={`chip${chosen.includes(i) ? " on" : ""}`} disabled={!mine} onClick={() => toggle(i)}
                      title={`${UNITS[u].name}: ${UNITS[u].faces.map((f) => (f.k ? "💀" : f.s ? "⚔".repeat(f.s) : "–")).join(" ")}`}>
                      {UNITS[u].icon} {UNITS[u].name}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <p className="center muted">
              Šance na výhru <b className="chance">{chance} %</b> · lebka na oddílu = oddíl padne, na hrdinovi = −1 ❤
              {game.queen.pos === pend.target && ` · královna zraní o ${RULES.queen.extraDamage} víc`}
            </p>
            {mine ? (
              <div className="row">
                <button className="grow" onClick={() => onAction({ type: "combatRoll", use: chosen })}>{actionLabel({ type: "combatRoll", use: chosen }, game)} 🎲</button>
              </div>
            ) : <p className="center hint">{fighter.name} vybírá oddíly…</p>}
          </>
        ) : (
          <>
            <div className="dice-row">
              {rolled.map((d, i) => <Die key={i} unit={d.unit} s={d.s} k={d.k} hero={fighter.hero ?? undefined} rolling delay={i * 0.08} />)}
            </div>
            <p className="center">Meče <b>{swords}</b>{bonus ? ` + ${bonus}` : ""} = <b>{swords + bonus}</b> proti síle <b>{strength}</b> →{" "}
              <b className={swords + bonus >= strength ? "good" : "bad"}>{swords + bonus >= strength ? "vyhráváš" : "zatím prohráváš"}</b></p>
            {mine ? (
              <div className="row wrap">
                {after.map((a, i) => (
                  <button key={i} className={`grow${a.type === "combatFinish" ? "" : " secondary"}`} onClick={() => onAction(a)}>
                    {actionLabel(a, game)}
                  </button>
                ))}
              </div>
            ) : <p className="center hint">{fighter.name} se rozhoduje…</p>}
          </>
        )}
      </div>
    );
  }

  if (result) {
    const win = result.result === "win";
    const who = game.players[result.player];
    return (
      <div className={`panel combat-result ${win ? "win" : "loss"}`} data-testid="combat-result">
        <div className="dice-row">
          {result.dice.map((d: DieRoll, i: number) => <Die key={i} unit={d.unit} s={d.s} k={d.k} hero={who?.hero ?? undefined} rolling delay={i * 0.08} />)}
        </div>
        <div className="reveal" style={{ animationDelay: `${COMBAT_REVEAL_DELAY - 0.4}s` }}>
          <p className="result-title">{win ? "Výhra!" : "Prohra – ústup"}</p>
          <p className="muted">{who?.name ?? "?"}: útok <b>{result.attack}</b> proti síle <b>{result.strength}</b>
            {result.wounds > 0 && <> · −{result.wounds} ❤</>}
            {result.lost.length > 0 && <> · padl: {result.lost.map((u) => UNITS[u].icon).join(" ")}</>}
          </p>
          {result.loot.length > 0 && (
            <div className="loot-row" data-testid="loot">
              <span className="label">Kořist</span>
              {result.loot.map((l, i) => (
                <span key={i} className="loot-token" style={{ animationDelay: `${COMBAT_REVEAL_DELAY + 0.2 + i * 0.35}s` }}>
                  {lootText(l)}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }
  return null;
}

type CombatShown = CombatEvent & { loot: LootId[] };

/** Výsledek poslední bitvy – kostky hned, výsledek po dopadu, po chvíli zmizí. */
function useCombatResult(events?: EventBatch): CombatShown | null {
  const [shown, setShown] = useState<CombatShown | null>(null);
  useEffect(() => {
    const c = events?.list.find((e): e is CombatEvent => e.type === "combat");
    if (!c) return;
    const loot = events!.list.flatMap((e) => (e.type === "loot" ? [e.loot] : []));
    setShown({ ...c, loot });
    const t = setTimeout(() => setShown(null), (COMBAT_REVEAL_DELAY + (loot.length ? 4.5 : 3)) * 1000);
    return () => clearTimeout(t);
  }, [events]);
  return shown;
}
