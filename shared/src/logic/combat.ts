/**
 * Souboj (krok 2.6, pravidla 6 a 8).
 *
 * Souboj začne vstupem na dlaždici s příšerou (pohyb, průzkum) nebo střelbou Vesny.
 *  1. `combatRoll({ jiskra })` – volitelně Ohnivá jiskra (+3), server hodí 2k6.
 *  2. Když hráč neprohrál/neremízoval, nebo nemá Přehoz osudu, souboj se hned vyhodnotí.
 *     Jinak čeká `combatReroll(use)`.
 *  útok = 2k6 + síla hrdiny + zbraně + družina a Kovárna + jiskra − jed; útok ≥ síla = výhra.
 *  Dvě 6 = výhra, dvě 1 = prohra.
 * Po souboji tah končí.
 */
import { RULES } from "../config.ts";
import { HEROES } from "../content/heroes.ts";
import { MONSTERS } from "../content/monsters.ts";
import { SPELL_JISKRA_BONUS } from "../content/items.ts";
import { edgeBetween, parseKey, type HexKey } from "../hex.ts";
import { d6, int } from "../rng.ts";
import { RES_IDS } from "../content/camp.ts";
import type { CombatPending, GameEvent, GameState, PlayerId, PlayerState } from "../types.ts";
import { adjacentConnected } from "./board.ts";
import { checkActor, combatPending, fail, ok, pushLog, type ActionResult } from "./common.ts";
import { winGame } from "./endgame.ts";
import { addPoison, damage } from "./health.ts";
import { consumeSpell, drawTreasure, gainTreasure, hasSpell, weaponBonus } from "./items.ts";
import { addSpore, burnSpores, infect } from "./spores.ts";
import { armyBonus, armyTakesLoss } from "./camp.ts";

export type CombatOutcome = "win" | "draw" | "loss";

/** Síla protivníka na dlaždici (královna slábne po zásazích). */
export function enemyStrength(state: GameState, target: HexKey): number {
  const m = state.board[target]?.monster;
  if (!m) throw new Error(`Na ${target} není příšera`);
  if (m === "queen") return RULES.queen.strength - RULES.queen.weakenPerHit * (RULES.queen.hp - state.queen.hp);
  return MONSTERS[m].strength;
}

/** Bonus hrdiny k hodu (bez kostek a bez jiskry). */
export function attackBonus(p: PlayerState, vsQueen: boolean): number {
  const str = p.hero ? HEROES[p.hero].strength : 0;
  return str + weaponBonus(p.weapons, vsQueen) + armyBonus(p) - p.poison;
}

export function outcome(dice: [number, number], attack: number, strength: number): CombatOutcome {
  if (dice[0] === 6 && dice[1] === 6) return "win";
  if (dice[0] === 1 && dice[1] === 1) return "loss";
  // jako v Karaku II: útok aspoň tak velký jako síla = výhra (remíza už není)
  return attack >= strength ? "win" : "loss";
}

/** Pravděpodobnost výhry pro daný bonus a sílu (pro UI nápovědu). */
export function winChance(bonus: number, strength: number): number {
  let w = 0;
  for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) if (outcome([a, b], a + b + bonus, strength) === "win") w++;
  return w / 36;
}

// ---------------------------------------------------------------- Vesna
/** Dlaždice, na které může Vesna teď vystřelit. */
export function shootTargets(state: GameState, playerId: PlayerId): HexKey[] {
  if (checkActor(state, playerId)) return [];
  const p = state.players[playerId];
  if (p.hero !== "vesna" || state.turn!.ab < RULES.cost.vesnaShot) return [];
  return adjacentConnected(state.board, p.pos).filter((k) => state.board[k].monster);
}

/** Akce (Vesna – Foukačka): souboj s příšerou na sousední propojené dlaždici. */
export function shoot(state: GameState, playerId: PlayerId, target: HexKey): ActionResult {
  const err = checkActor(state, playerId);
  if (err) return fail(err);
  if (state.players[playerId].hero !== "vesna") return fail("Střílet umí jen Vesna.");
  if (state.turn!.ab < RULES.cost.vesnaShot) return fail("Nemáš dost akčních bodů.");
  if (!shootTargets(state, playerId).includes(target)) return fail("Na tuhle dlaždici nedostřelíš.");
  state.turn!.ab -= RULES.cost.vesnaShot;
  state.turn!.pending = combatPending(target, true);
  return ok();
}

// ---------------------------------------------------------------- hod
function pendingCombat(state: GameState, playerId: PlayerId): CombatPending | string {
  const turn = state.turn;
  if (state.phase !== "playing" || !turn || turn.player !== playerId) return "Teď nejsi na tahu.";
  if (turn.pending?.kind !== "combat") return "Teď neprobíhá souboj.";
  return turn.pending;
}

/** Akce: hodit kostkami (volitelně s Ohnivou jiskrou). */
export function combatRoll(state: GameState, playerId: PlayerId, opts: { jiskra?: boolean } = {}): ActionResult {
  const c = pendingCombat(state, playerId);
  if (typeof c === "string") return fail(c);
  if (c.stage !== "before") return fail("Už jsi hodil.");
  const p = state.players[playerId];
  const events: GameEvent[] = [];
  if (opts.jiskra) {
    if (!hasSpell(p, "jiskra")) return fail("Nemáš Ohnivou jiskru (nebo máš Plesnivé ruce).");
    consumeSpell(p, "jiskra", events);
    c.jiskra = true;
  }
  c.dice = [d6(state.rng), d6(state.rng)];
  const { attack, strength } = numbers(state, p, c);
  if (outcome(c.dice, attack, strength) !== "win" && hasSpell(p, "prehoz")) {
    c.stage = "after";
    pushLog(state, events);
    return ok(events);
  }
  return resolve(state, p, c, events);
}

/** Akce: po nepovedeném hodu použít Přehoz osudu (nebo ne). */
export function combatReroll(state: GameState, playerId: PlayerId, use: boolean): ActionResult {
  const c = pendingCombat(state, playerId);
  if (typeof c === "string") return fail(c);
  if (c.stage !== "after") return fail("Teď se nedá přehazovat.");
  const p = state.players[playerId];
  const events: GameEvent[] = [];
  if (use) {
    consumeSpell(p, "prehoz", events);
    c.dice = [d6(state.rng), d6(state.rng)];
  }
  return resolve(state, p, c, events);
}

function numbers(state: GameState, p: PlayerState, c: CombatPending) {
  const vsQueen = state.board[c.target].monster === "queen";
  const attack = c.dice![0] + c.dice![1] + attackBonus(p, vsQueen) + (c.jiskra ? SPELL_JISKRA_BONUS : 0);
  return { attack, strength: enemyStrength(state, c.target), vsQueen };
}

// ---------------------------------------------------------------- vyhodnocení
function resolve(state: GameState, p: PlayerState, c: CombatPending, events: GameEvent[]): ActionResult {
  const turn = state.turn!;
  const tile = state.board[c.target];
  const monster = tile.monster!;
  const { attack, strength } = numbers(state, p, c);
  const result = outcome(c.dice!, attack, strength);
  events.push({ type: "combat", player: p.id, target: c.target, monster, dice: c.dice!, attack, strength, result });

  const retreat = () => {
    if (!c.ranged && turn.cameFrom) {
      events.push({ type: "move", player: p.id, from: p.pos, to: turn.cameFrom });
      p.pos = turn.cameFrom;
    }
  };

  turn.pending = null;
  turn.over = true;
  turn.ab = 0;

  if (monster === "queen") {
    if (result === "win") {
      state.queen.hp--;
      p.stats.kills++;
      events.push({ type: "queenHit", player: p.id, hpLeft: state.queen.hp });
      if (state.queen.hp <= 0) {
        p.fame.queen += RULES.queen.lastFame;
        tile.monster = null;
        winGame(state, p.id, events);
      } else {
        p.fame.queen += RULES.queen.hitFame;
        for (const n of adjacentConnected(state.board, c.target)) infect(state, n, events);
        retreat();
      }
    } else if (result === "draw") {
      retreat();
    } else {
      retreat();
      if (!armyTakesLoss(p, events)) damage(state, p, RULES.queen.lossDamage, "Houbová královna", events);
      addSpore(state, RULES.queen.lossSpore, events);
    }
    pushLog(state, events);
    return ok(events);
  }

  const def = MONSTERS[monster];
  if (result === "win") {
    tile.monster = null;
    p.trophies.push(def.id);
    p.fame.trophies += def.fame;
    p.stats.kills++;
    if (def.onDefeat === "infectTile") infect(state, c.target, events);
    if (def.onDefeat === "dropKey") tile.items.push("key");
    if (def.onDefeat === "giveTreasure") {
      const t = drawTreasure(state);
      if (t) gainTreasure(state, p, t, events);
    }
    if (!c.ranged && p.weapons.includes("sekera") && tile.infected) burnSpores(state, p, c.target, events);
    // kořist: každá poražená příšera dá surovinu na stavby a družinu (pravidla 15)
    const res = RES_IDS[int(state.rng, 0, RES_IDS.length - 1)];
    p.res[res] += 1;
    events.push({ type: "loot", player: p.id, res });
  } else if (result === "draw") {
    retreat();
  } else {
    retreat();
    if (c.ranged && p.hero === "vesna") {
      // Foukačka: prohra bez zranění
    } else if (armyTakesLoss(p, events)) {
      // golem schytal zásah
    } else if (def.onLoss === "poison") addPoison(state, p, events);
    else if (def.onLoss === "damage2") damage(state, p, 2, def.name, events);
    else {
      damage(state, p, 1, def.name, events);
      if (def.onLoss === "damage1Stun" && p.hp > 0) p.stunned = true;
    }
  }
  pushLog(state, events);
  return ok(events);
}

/** Pro UI: z jaké strany hrdina na příšeru útočí (pro natočení animace). */
export function attackEdge(from: HexKey, target: HexKey) {
  return edgeBetween(parseKey(from), parseKey(target));
}
