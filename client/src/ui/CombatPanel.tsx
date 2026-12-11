/**
 * Bitva v UI: před hodem – proti komu, síla, výběr oddílů, šance na výhru;
 * házení – kostky jedna po druhé (kostka se chvíli točí, pak dopadne), kolik mečů chybí, živá šance;
 * po hodu – jiskra / přehoz / vyhodnotit;
 * výsledek (všem hráčům) – kostky, útok vs. síla, ztráty a kořist.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import {
  HERO_FACES, HEROES, MONSTERS, QUEEN_NAME, RULES, UNITS, diceToThrow, enemyStrength, jiskraBonus, liveWinChance, weaponBonus, winChance,
  type Action, type CombatPending, type PlayerState, type DieRoll, type Face, type GameEvent, type GameState, type LootId, type PublicGame, type UnitId,
} from "@game/shared";
import { actionLabel, lootText } from "./text.ts";
import { portrait } from "./Hud.tsx";
import { MONSTER_MODEL } from "../scene/modelMap.ts";
import type { EventBatch } from "../scene/board/Board.tsx";
import { COMBAT_REVEAL_DELAY } from "../scene/board/Board.tsx";
import { play } from "../audio/sound.ts";
import { uiPrefs } from "../prefs.ts";

type CombatEvent = Extract<GameEvent, { type: "combat" }>;

const faceOf = (unit: UnitId | "hero", face: number): Face => (unit === "hero" ? HERO_FACES : UNITS[unit].faces)[face];

/** Jak dlouho se kostka „točí“ (náhodné stěny), než ukáže, co padlo. */
export const TUMBLE_MS = 900;

/**
 * Jedna kostka: meče a lebky, nahoře kdo hází.
 * `tumble` = právě hozená: chvíli střídá náhodné stěny, pak dopadne (se zvukem, když `sound`).
 */
export function Die({ unit, s, k, hero, rolling = false, tumble = false, sound = false, delay = 0 }: {
  unit: UnitId | "hero"; s: number; k: number; hero?: string; rolling?: boolean; tumble?: boolean; sound?: boolean; delay?: number;
}) {
  const [thrown] = useState(tumble); // platí, jak to bylo při vložení – rodič pak už kostku za novou nepovažuje
  const [spin, setSpin] = useState<Face | null>(() => (tumble && !uiPrefs().calm ? { s: 0, k: 0 } : null));
  useEffect(() => {
    if (!spin) return;
    const faces = unit === "hero" ? HERO_FACES : UNITS[unit].faces;
    if (sound) play("dice", delay);
    const iv = setInterval(() => setSpin(faces[Math.floor(Math.random() * 6)]), 70);
    const t = setTimeout(() => { clearInterval(iv); setSpin(null); }, delay * 1000 + TUMBLE_MS);
    return () => { clearInterval(iv); clearTimeout(t); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- točí se jen po vložení
  if (spin) { s = spin.s; k = spin.k; }
  return (
    <span className={`die${unit === "hero" ? " hero" : ""}${k > 0 ? " skull" : ""}${rolling || thrown ? " rolling" : ""}${spin ? " spinning" : thrown ? " landed" : ""}`}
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

  // Kolik kostek už hráč viděl dopadnout – točí se jen nové (i ve výsledku po poslední kostce).
  // Ref drží stav z minulého vykreslení; nová bitva (výběr oddílů) ho vynuluje, přehoz nechá jen hrdinu.
  const seenRef = useRef({ target: "", n: 0, rerolled: false });
  const prev = seenRef.current;
  const live = pend?.kind === "combat" ? pend : null;
  const seenFor = (target: string, rerolled: boolean) =>
    prev.target !== target ? 0 : prev.rerolled !== rerolled ? 1 : prev.n;
  useEffect(() => {
    if (live) seenRef.current = { target: live.target, n: live.dice.length, rerolled: live.rerolled };
  });

  const landed = useLanded(live);

  const chosen = useMemo(() => (fighter ? pick ?? fighter.units.map((_, i) => i) : []), [pick, fighter]);

  if (pend?.kind === "combat" && fighter) {
    const strength = enemyStrength(game as unknown as GameState, pend.target);
    const enemy = enemyOf(game, pend.target);
    const mine = game.turn!.player === me;
    const bonus = weaponBonus(fighter) + pend.jiskry * jiskraBonus(fighter);
    const toggle = (i: number) => setPick(chosen.includes(i) ? chosen.filter((x) => x !== i) : [...chosen, i].sort((a, b) => a - b));
    const before = pend.stage === "before";
    // jiskry v inventáři jde seslat až po hodu – šance s nimi počítá
    const sparks = pend.jiskry + fighter.spells.filter((x) => x === "jiskra").length;
    const chance = Math.round(winChance(fighter, chosen.map((i) => fighter.units[i]), strength, sparks) * 100);
    const rolled = pend.dice.map((d) => ({ ...d, ...faceOf(d.unit, d.face) }));
    // ukazatel počítá jen kostky, které už dopadly (dokud se točí, výsledek se neprozradí)
    const swords = rolled.slice(0, landed).reduce((s, d) => s + d.s, 0);
    const spinning = landed < rolled.length;
    const spareSparks = (sparks - pend.jiskry) * jiskraBonus(fighter);
    const liveChance = Math.round(liveWinChance(fighter as unknown as PlayerState, { ...pend, dice: pend.dice.slice(0, landed) }, strength - spareSparks) * 100);
    const after = legal.filter((a) => a.type === "combatSpell" || a.type === "combatReroll" || a.type === "combatFinish");
    const rolling = pend.stage === "rolling";
    const todo = diceToThrow(fighter as unknown as PlayerState, pend);
    const throwOne = legal.find((a) => a.type === "combatThrow" && !a.all);
    const throwAll = legal.find((a) => a.type === "combatThrow" && a.all);
    const seen = seenFor(pend.target, pend.rerolled);
    const fresh = (i: number) => i >= seen;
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
                <button className="grow" onClick={() => onAction({ type: "combatRoll", use: chosen })}>{actionLabel({ type: "combatRoll", use: chosen }, game)} ⚔</button>
              </div>
            ) : <p className="center hint">{fighter.name} vybírá oddíly…</p>}
          </>
        ) : (
          <>
            <ThrowMeter attack={swords + bonus} strength={strength}
              chance={rolling || spinning ? liveChance : null} />
            <div className="dice-row">
              {rolled.map((d, i) => (
                <Die key={`${i}${i > 0 && pend.rerolled ? "r" : ""}`} unit={d.unit} s={d.s} k={d.k} hero={fighter.hero ?? undefined}
                  tumble={fresh(i)} sound={fresh(i)} delay={Math.max(0, i - seen) * 0.25} />
              ))}
              {todo.slice(rolled.length).map((u, j) => (
                <button key={`slot${j}`} className={`die slot${j === 0 ? " next" : ""}`} disabled={!mine || j > 0 || spinning}
                  title={j === 0 ? "Hodit touto kostkou (Enter)" : "Na řadě později"}
                  onClick={() => throwOne && onAction(throwOne)}>
                  <span className="die-who">{u === "hero" ? "🧙" : UNITS[u].icon}</span>
                  <span className="die-face">{j === 0 && mine ? "🎲" : "?"}</span>
                </button>
              ))}
            </div>
            {rolling && mine ? (
              <div className="row wrap">
                {throwOne && <button className="grow" disabled={spinning} onClick={() => onAction(throwOne)}>🎲 Hodit: {dieName(todo[rolled.length])}</button>}
                {throwAll && <button className="secondary" disabled={spinning} onClick={() => onAction(throwAll)}>{actionLabel(throwAll, game)}</button>}
              </div>
            ) : rolling ? <p className="center hint">{fighter.name} hází…</p> : spinning ? <p className="center hint">🎲 …</p> : mine ? (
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
    const resultSeen = prev.target === result.target ? prev.n : 0;
    const who = game.players[result.player];
    return (
      <div className={`panel combat-result ${win ? "win" : "loss"}`} data-testid="combat-result">
        <div className="dice-row">
          {result.dice.map((d: DieRoll, i: number) => (
            <Die key={i} unit={d.unit} s={d.s} k={d.k} hero={who?.hero ?? undefined}
              tumble={i >= resultSeen} delay={Math.max(0, i - resultSeen) * 0.25} />
          ))}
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

/**
 * Kolik kostek bitvy už dopadlo: nové se točí TUMBLE_MS (víc naráz po 0,25 s), pak se započítají.
 * Nová bitva začíná od nuly, přehoz (Vesna) nechá jen kostku hrdiny.
 */
function useLanded(live: CombatPending | null): number {
  const key = live ? `${live.target}|${live.rerolled}` : "";
  const n = live?.dice.length ?? 0;
  const [done, setDone] = useState({ key: "", n: 0 });
  const base = done.key === key ? done.n : live?.rerolled ? 1 : 0;
  const landed = Math.min(n, base);
  useEffect(() => {
    if (landed >= n) { if (done.key !== key || done.n !== n) setDone({ key, n }); return; }
    const t = setTimeout(() => setDone({ key, n }), uiPrefs().calm ? 0 : TUMBLE_MS + (n - landed - 1) * 250);
    return () => clearTimeout(t);
  }, [key, n, landed, done]);
  return landed;
}

const dieName = (u: UnitId | "hero" | undefined) => (!u ? "" : u === "hero" ? "kostka hrdiny" : UNITS[u].name);

/** Ukazatel napětí: kolik mečů už je, kolik chybí, a šance, že to zbývající kostky doženou. */
function ThrowMeter({ attack, strength, chance }: { attack: number; strength: number; chance: number | null }) {
  const need = strength - attack;
  const pct = Math.min(100, Math.round((attack / Math.max(1, strength)) * 100));
  return (
    <div className="throw-meter">
      <div className="bar"><span className={need <= 0 ? "full" : ""} style={{ width: `${pct}%` }} /></div>
      <p className="center">
        ⚔ <b>{attack}</b> / síla <b>{strength}</b> →{" "}
        {need <= 0 ? <b className="good">máš dost!</b> : <b className="bad">chybí {need} ⚔</b>}
        {chance !== null && need > 0 && <span className="muted"> · šance teď <b className="chance">{chance} %</b></span>}
      </p>
    </div>
  );
}
