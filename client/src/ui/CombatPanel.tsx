/**
 * Souboj v UI (krok 5.9): před hodem – kdo s kým, síla, šance na výhru a tlačítka hodu;
 * po hodu (všem hráčům) – výsledek, až 3D kostky dopadnou.
 */
import { useEffect, useState } from "react";
import {
  HEROES, LOOT, MONSTERS, SPELL_JISKRA_BONUS, TREASURES, attackBonus, enemyStrength, winChance, type Action, type GameEvent, type LootId, type GameState, type PublicGame,
} from "@game/shared";
import { actionLabel } from "./text.ts";
import { portrait } from "./Hud.tsx";
import type { EventBatch } from "../scene/board/Board.tsx";
import { COMBAT_REVEAL_DELAY } from "../scene/board/Board.tsx";

type CombatEvent = Extract<GameEvent, { type: "combat" }>;
const monsterName = (m: string) => (m === "queen" ? "Houbová královna" : MONSTERS[m as keyof typeof MONSTERS].name);
const RESULT = {
  win: { title: "Výhra!", cls: "win" },
  draw: { title: "Remíza – ústup", cls: "draw" },
  loss: { title: "Prohra", cls: "loss" },
} as const;

export function CombatPanel({ game, me, legal, events, onAction }: {
  game: PublicGame; me: string; legal: Action[]; events?: EventBatch; onAction: (a: Action) => void;
}) {
  const result = useCombatResult(events);
  const pend = game.turn?.pending;
  const fighter = game.turn ? game.players[game.turn.player] : null;

  if (pend?.kind === "combat" && fighter) {
    const monster = game.board[pend.target]?.monster ?? (game.queen.pos === pend.target ? "queen" : null);
    if (!monster) return null;
    const vsQueen = monster === "queen";
    const strength = enemyStrength(game as unknown as GameState, pend.target);
    const bonus = attackBonus(fighter, vsQueen) + (pend.jiskra ? SPELL_JISKRA_BONUS : 0);
    const chance = Math.round(winChance(bonus, strength) * 100);
    const mine = game.turn!.player === me;
    const rolls = legal.filter((a) => a.type === "combatRoll" || a.type === "combatReroll");
    return (
      <div className="panel combat-panel" data-testid="combat">
        <div className="vs">
          <div className="side">
            {fighter.hero && <img className="portrait big" src={portrait(fighter.hero)} alt="" />}
            <b>{fighter.name}</b>
            <span className="muted">{fighter.hero ? HEROES[fighter.hero].name : ""}</span>
            <span className="num">2k6 + {bonus}</span>
          </div>
          <span className="vs-x">⚔</span>
          <div className="side">
            <img className="portrait big" src={portrait(monster)} alt="" />
            <b>{monsterName(monster)}</b>
            <span className="muted">{pend.ranged ? "střelba" : "souboj"}</span>
            <span className="num">síla {strength}</span>
          </div>
        </div>
        {pend.stage === "after" && pend.dice ? (
          <p className="center">Padlo <b>{pend.dice[0]} + {pend.dice[1]}</b> = {pend.dice[0] + pend.dice[1] + bonus} – to nestačí.</p>
        ) : (
          <p className="center muted">Šance na výhru <b className="chance">{chance} %</b> · dvě šestky vždy vyhrají, dvě jedničky prohrají</p>
        )}
        {mine ? (
          <div className="row">
            {rolls.map((a, i) => (
              <button key={i} className={`grow${a.type === "combatReroll" && !a.use ? " secondary" : ""}`} onClick={() => onAction(a)}>
                {actionLabel(a, game)}
              </button>
            ))}
          </div>
        ) : (
          <p className="center hint">{fighter.name} hází…</p>
        )}
      </div>
    );
  }

  if (result) {
    const r = RESULT[result.result];
    const who = game.players[result.player]?.name ?? "?";
    return (
      <div className={`panel combat-result ${r.cls}`} data-testid="combat-result">
        <p className="result-title">{r.title}</p>
        <p>{who} vs. {monsterName(result.monster)}</p>
        <p className="muted">hod {result.dice[0]} + {result.dice[1]} → útok <b>{result.attack}</b> proti síle <b>{result.strength}</b></p>
        {result.loot.length > 0 && (
          <div className="loot-row" data-testid="loot">
            <span className="label">Kořist</span>
            {result.loot.map((l, i) => (
              <span key={i} className="loot-token" title={LOOT[l.id].text} style={{ animationDelay: `${0.25 + i * 0.35}s` }}>
                <span className="loot-icon">{LOOT[l.id].icon}</span>
                {l.item ? TREASURES[l.item as keyof typeof TREASURES]?.name ?? LOOT[l.id].name : LOOT[l.id].name}
              </span>
            ))}
          </div>
        )}
      </div>
    );
  }
  return null;
}

type LootShown = { id: LootId; item?: string };
type CombatShown = CombatEvent & { loot: LootShown[] };

/** Kořist ze souboje: žetony + co z „pokladu“ vypadlo (událost item/gain hned za ním). */
function lootOf(list: readonly GameEvent[]): LootShown[] {
  const out: LootShown[] = [];
  list.forEach((e, i) => {
    if (e.type !== "loot") return;
    const next = list[i + 1];
    out.push({ id: e.loot, item: e.loot === "poklad" && next?.type === "item" && next.action === "gain" ? next.item : undefined });
  });
  return out;
}

/** Výsledek posledního souboje – ukáže se, až kostky dopadnou, a po chvíli zmizí. */
function useCombatResult(events?: EventBatch): CombatShown | null {
  const [shown, setShown] = useState<CombatShown | null>(null);
  useEffect(() => {
    const c = events?.list.find((e): e is CombatEvent => e.type === "combat");
    if (!c) return;
    const loot = lootOf(events!.list);
    const t1 = setTimeout(() => setShown({ ...c, loot }), COMBAT_REVEAL_DELAY * 1000);
    const t2 = setTimeout(() => setShown(null), (COMBAT_REVEAL_DELAY + (loot.length ? 4.2 : 2.6)) * 1000);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [events]);
  return shown;
}
