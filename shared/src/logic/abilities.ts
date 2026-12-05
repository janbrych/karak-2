/**
 * Schopnosti hrdinů a spálení spor (krok 2.8, pravidla 7 a 4.2).
 *
 * | Hrdina   | Schopnost       | Kde je v kódu                                  |
 * |----------|-----------------|------------------------------------------------|
 * | Mirra    | Odvar           | `mirraHeal` zde, bonus k odpočinku v rest.ts   |
 * | Borek    | Mechová zbroj   | `poisonAtTurnEnd` zde                          |
 * | Vesna    | Foukačka        | `shoot` v combat.ts                            |
 * | Kamenec  | Znalost chrámu  | `explore` / `chooseTile` v explore.ts          |
 * | Žár      | Plamenná dlaň   | `burn` zde (cena 1 AB, i sousední dlaždice)    |
 * | Šedka    | Stín            | `reachable` v movement.ts, paklíč v inventory.ts |
 */
import { RULES } from "../config.ts";
import { EDGES, hexKey, neighbor, parseKey, type HexKey } from "../hex.ts";
import type { GameEvent, GameState, PlayerId, PlayerState } from "../types.ts";
import { checkActor, fail, ok, pushLog, type ActionResult } from "./common.ts";
import { addPoison, heal } from "./health.ts";
import { burnSpores } from "./spores.ts";
import { shootTargets } from "./combat.ts";

// ---------------------------------------------------------------- spálení spor (všichni, Žár levněji)
export function burnCost(p: PlayerState): number {
  return p.hero === "zar" ? RULES.cost.burnZar : RULES.cost.burn;
}

/** Dlaždice, kde hráč teď může spálit spory: vlastní, Žár i sousední. */
export function burnTargets(state: GameState, playerId: PlayerId): HexKey[] {
  if (checkActor(state, playerId)) return [];
  const p = state.players[playerId];
  if (state.turn!.ab < burnCost(p)) return [];
  const keys: HexKey[] = [p.pos];
  if (p.hero === "zar") {
    const h = parseKey(p.pos);
    keys.push(...EDGES.map((e) => hexKey(neighbor(h, e))));
  }
  return keys.filter((k) => state.board[k]?.infected);
}

/** Akce: Spálit spory (2 AB, Žár 1 AB). Sporoměr −1, +1 slávy max 1× za tah. */
export function burn(state: GameState, playerId: PlayerId, target?: HexKey): ActionResult {
  const err = checkActor(state, playerId);
  if (err) return fail(err);
  const p = state.players[playerId];
  const key = target ?? p.pos;
  if (state.turn!.ab < burnCost(p)) return fail("Nemáš dost akčních bodů.");
  if (key !== p.pos && p.hero !== "zar") return fail("Spory můžeš pálit jen na své dlaždici.");
  if (!burnTargets(state, playerId).includes(key)) return fail("Tady nejsou žádné spory k spálení.");
  state.turn!.ab -= burnCost(p);
  const events: GameEvent[] = [];
  burnSpores(state, p, key, events);
  pushLog(state, events);
  return ok(events);
}

// ---------------------------------------------------------------- Mirra – Odvar
/** Hráči, které může Mirra teď ošetřit (na stejné dlaždici, zranění). */
export function mirraHealTargets(state: GameState, playerId: PlayerId): PlayerId[] {
  if (checkActor(state, playerId)) return [];
  const p = state.players[playerId];
  if (p.hero !== "mirra" || state.turn!.ab < RULES.cost.mirraHeal) return [];
  return state.order.filter((id) => id !== playerId && state.players[id].pos === p.pos && state.players[id].hp < state.players[id].maxHp);
}

/** Akce (Mirra – Odvar): za 1 AB vyléčí 1 život jinému hrdinovi na své dlaždici. */
export function mirraHeal(state: GameState, playerId: PlayerId, target: PlayerId): ActionResult {
  const err = checkActor(state, playerId);
  if (err) return fail(err);
  if (state.players[playerId].hero !== "mirra") return fail("Odvar umí jen Mirra.");
  if (!mirraHealTargets(state, playerId).includes(target)) return fail("Tohoto hrdinu teď ošetřit nemůžeš.");
  state.turn!.ab -= RULES.cost.mirraHeal;
  const events: GameEvent[] = [];
  heal(state.players[target], 1, events);
  pushLog(state, events);
  return ok(events);
}

// ---------------------------------------------------------------- Borek – Mechová zbroj
/** Konec tahu na zamořené dlaždici = +1 jed (Borek je imunní). Volá konec tahu (krok 2.10). */
export function poisonAtTurnEnd(state: GameState, p: PlayerState, events: GameEvent[]): void {
  if (p.hero === "borek") return;
  if (state.board[p.pos]?.infected) addPoison(state, p, events);
}

// ---------------------------------------------------------------- přehled pro UI
export type AbilityAction =
  | { kind: "burn"; targets: HexKey[]; cost: number }
  | { kind: "mirraHeal"; targets: PlayerId[] }
  | { kind: "shoot"; targets: HexKey[] }
  | { kind: "lockpick" };

/** Schopnosti a speciální akce, které hráč může teď použít (pro tlačítka v UI). */
export function availableAbilities(state: GameState, playerId: PlayerId): AbilityAction[] {
  if (checkActor(state, playerId)) return [];
  const p = state.players[playerId];
  const out: AbilityAction[] = [];
  const bt = burnTargets(state, playerId);
  if (bt.length) out.push({ kind: "burn", targets: bt, cost: burnCost(p) });
  const mh = mirraHealTargets(state, playerId);
  if (mh.length) out.push({ kind: "mirraHeal", targets: mh });
  const st = shootTargets(state, playerId);
  if (st.length) out.push({ kind: "shoot", targets: st });
  const turn = state.turn!;
  if (p.hero === "sedka" && state.board[p.pos].chest && !turn.lockpickUsed && turn.ab >= RULES.cost.sedkaLockpick) {
    out.push({ kind: "lockpick" });
  }
  return out;
}
