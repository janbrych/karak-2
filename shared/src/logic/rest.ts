/**
 * Odpočinek a začátek tahu (krok 2.9, pravidla 4.1, 11).
 *
 * Odpočinek (2 AB):
 *  - na Svatyni: +2 životy, pryč všechen jed a kletba
 *  - jinde: +1 život, −1 jed
 *  - Mirra (Odvar): +1 život navíc
 *
 * Začátek tahu:
 *  - jed: server hodí k6, na 1–2 hrdina ztrácí 1 život (může padnout)
 *  - omráčení: tah se přeskočí a omráčení zmizí
 */
import { RULES } from "../config.ts";
import { d6 } from "../rng.ts";
import type { GameEvent, GameState, PlayerId } from "../types.ts";
import { checkActor, fail, ok, pushLog, type ActionResult } from "./common.ts";
import { damage, heal } from "./health.ts";

export function canRest(state: GameState, playerId: PlayerId): boolean {
  return !checkActor(state, playerId) && state.turn!.ab >= RULES.cost.rest;
}

/** Akce: odpočinek. */
export function rest(state: GameState, playerId: PlayerId): ActionResult {
  const err = checkActor(state, playerId);
  if (err) return fail(err);
  if (state.turn!.ab < RULES.cost.rest) return fail("Odpočinek stojí 2 akční body.");
  const p = state.players[playerId];
  const shrine = state.board[p.pos].def === "svatyne";
  const bonus = p.hero === "mirra" ? RULES.rest.mirraBonus : 0;
  state.turn!.ab -= RULES.cost.rest;
  const events: GameEvent[] = [];
  heal(p, (shrine ? RULES.rest.healShrine : RULES.rest.heal) + bonus, events);
  if (shrine) {
    p.poison = 0;
    p.curse = null;
  } else {
    p.poison = Math.max(0, p.poison - 1);
  }
  pushLog(state, events);
  return ok(events);
}

export type TurnStartResult = { skip: boolean; events: GameEvent[] };

/**
 * Efekty začátku tahu. Volá se při předání tahu (krok 2.10).
 * Vrací `skip: true`, když hráč tah vynechává (omráčení, pád na jed).
 */
export function applyTurnStart(state: GameState, playerId: PlayerId): TurnStartResult {
  const p = state.players[playerId];
  const events: GameEvent[] = [];
  if (p.poison > 0) {
    const roll = d6(state.rng);
    if (roll <= RULES.poisonDamageMax) damage(state, p, 1, "jed", events);
  }
  if (state.result) return { skip: true, events };
  if (p.stunned) {
    p.stunned = false;
    return { skip: true, events };
  }
  return { skip: false, events };
}
