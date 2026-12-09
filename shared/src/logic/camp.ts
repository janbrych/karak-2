/**
 * Těžba, stavby a družina (pravidla 15).
 *
 *  - Těžit (1 AB): stojíš na Houbovém háji / Podzemním potoce, který není zamořený a má zásoby → +1 surovina.
 *  - Postavit (1 AB + suroviny): na volné dlaždici bez symbolu, příšery, truhly, zamoření a jiné budovy.
 *    Každý druh budovy může mít hráč jen jednou.
 *  - Vycvičit (1 AB + suroviny): stojíš ve svých Kasárnách, v družině je místo (max. 2 jednotky).
 *
 * Družina v souboji: každá jednotka přidá svou sílu k útoku, Kovárna +1.
 * Prohraný souboj: Krystalový golem schytá zásah místo hrdiny (rozpadne se), jinak padne jeden skřet.
 * Pád hrdiny: družina se rozuteče, hrdina se probere ve svém Táboře (má-li ho).
 */
import { RULES } from "../config.ts";
import { BUILDINGS, BUILDING_IDS, BUILD_TILES, RES_IDS, RESOURCES, UNITS, UNIT_IDS, type BuildingId, type Cost, type ResId, type UnitId } from "../content/camp.ts";
import type { HexKey } from "../hex.ts";
import type { GameEvent, GameState, PlayerId, PlayerState } from "../types.ts";
import { checkActor, fail, ok, pushLog, type ActionResult } from "./common.ts";
import { heal } from "./health.ts";

export const canAfford = (p: Pick<PlayerState, "res">, c: Cost): boolean => RES_IDS.every((r) => p.res[r] >= c[r]);

function pay(p: PlayerState, c: Cost): void {
  for (const r of RES_IDS) p.res[r] -= c[r];
}

// ---------------------------------------------------------------- těžba
/** Co by hráč teď vytěžil (nebo null). */
export function mineTarget(state: GameState, playerId: PlayerId): ResId | null {
  if (checkActor(state, playerId) || state.turn!.ab < RULES.cost.mine) return null;
  const tile = state.board[state.players[playerId].pos];
  if (!tile || tile.stock <= 0 || tile.infected) return null;
  return RES_IDS.find((r) => RESOURCES[r].from === tile.def) ?? null;
}

/** Akce: Těžit. */
export function mine(state: GameState, playerId: PlayerId): ActionResult {
  const err = checkActor(state, playerId);
  if (err) return fail(err);
  const res = mineTarget(state, playerId);
  if (!res) {
    const tile = state.board[state.players[playerId].pos];
    if (state.turn!.ab < RULES.cost.mine) return fail("Nemáš dost akčních bodů.");
    if (tile?.infected) return fail("Zamořená dlaždice se nedá těžit – nejdřív spal spory.");
    return fail("Tady není co těžit (jen Houbový háj a Podzemní potok, dokud mají zásoby).");
  }
  const p = state.players[playerId];
  state.turn!.ab -= RULES.cost.mine;
  state.board[p.pos].stock--;
  p.res[res]++;
  const events: GameEvent[] = [{ type: "mine", player: playerId, pos: p.pos, res }];
  pushLog(state, events);
  return ok(events);
}

// ---------------------------------------------------------------- stavby
/** Dá se na dlaždici stavět? (bez ohledu na hráče) */
export function buildableTile(state: GameState, key: HexKey): boolean {
  const t = state.board[key];
  return !!t && BUILD_TILES.includes(t.def) && !t.building && !t.monster && !t.chest && !t.infected;
}

/** Které budovy teď hráč může postavit tam, kde stojí. */
export function buildOptions(state: GameState, playerId: PlayerId): BuildingId[] {
  if (checkActor(state, playerId) || state.turn!.ab < RULES.cost.build) return [];
  const p = state.players[playerId];
  if (!buildableTile(state, p.pos)) return [];
  return BUILDING_IDS.filter((b) => !p.built.includes(b) && canAfford(p, BUILDINGS[b].cost));
}

/** Akce: Postavit budovu na své dlaždici. */
export function build(state: GameState, playerId: PlayerId, building: BuildingId): ActionResult {
  const err = checkActor(state, playerId);
  if (err) return fail(err);
  const def = BUILDINGS[building];
  if (!def) return fail("Neznámá budova.");
  const p = state.players[playerId];
  if (p.built.includes(building)) return fail(`${def.name} už máš.`);
  if (state.turn!.ab < RULES.cost.build) return fail("Nemáš dost akčních bodů.");
  if (!buildableTile(state, p.pos)) return fail("Tady se stavět nedá (jen na volné chodbě, síni, háji nebo potoce).");
  if (!canAfford(p, def.cost)) return fail("Nemáš dost surovin.");
  state.turn!.ab -= RULES.cost.build;
  pay(p, def.cost);
  p.built.push(building);
  state.board[p.pos].building = { kind: building, owner: playerId };
  const events: GameEvent[] = [{ type: "build", player: playerId, pos: p.pos, building }];
  pushLog(state, events);
  return ok(events);
}

/** Kde má hráč budovu daného druhu. */
export function buildingOf(state: Pick<GameState, "board">, playerId: PlayerId, kind: BuildingId): HexKey | null {
  for (const [key, t] of Object.entries(state.board)) {
    if (t.building?.kind === kind && t.building.owner === playerId) return key as HexKey;
  }
  return null;
}

// ---------------------------------------------------------------- družina
/** Které jednotky teď hráč může vycvičit. */
export function trainOptions(state: GameState, playerId: PlayerId): UnitId[] {
  if (checkActor(state, playerId) || state.turn!.ab < RULES.cost.train) return [];
  const p = state.players[playerId];
  const b = state.board[p.pos]?.building;
  if (b?.kind !== "kasarna" || b.owner !== playerId || p.units.length >= RULES.camp.maxUnits) return [];
  return UNIT_IDS.filter((u) => canAfford(p, UNITS[u].cost));
}

/** Akce: Vycvičit jednotku v Kasárnách. */
export function train(state: GameState, playerId: PlayerId, unit: UnitId): ActionResult {
  const err = checkActor(state, playerId);
  if (err) return fail(err);
  const def = UNITS[unit];
  if (!def) return fail("Neznámá jednotka.");
  const p = state.players[playerId];
  const b = state.board[p.pos]?.building;
  if (b?.kind !== "kasarna" || b.owner !== playerId) return fail("Cvičit jde jen ve vlastních Kasárnách.");
  if (p.units.length >= RULES.camp.maxUnits) return fail(`Družina je plná (max. ${RULES.camp.maxUnits}).`);
  if (state.turn!.ab < RULES.cost.train) return fail("Nemáš dost akčních bodů.");
  if (!canAfford(p, def.cost)) return fail("Nemáš dost surovin.");
  state.turn!.ab -= RULES.cost.train;
  pay(p, def.cost);
  p.units.push(unit);
  const events: GameEvent[] = [{ type: "train", player: playerId, unit }];
  pushLog(state, events);
  return ok(events);
}

/** Bonus k útoku od družiny a Kovárny. */
export function armyBonus(p: Pick<PlayerState, "units" | "built">): number {
  const units = (p.units ?? []).reduce((n, u) => n + UNITS[u].strength, 0);
  return units + ((p.built ?? []).includes("kovarna") ? RULES.camp.forgeBonus : 0);
}

/**
 * Prohraný souboj: golem schytá zásah (vrací true = hrdina bez zranění),
 * jinak padne jeden skřet (vrací false).
 */
export function armyTakesLoss(p: PlayerState, events: GameEvent[]): boolean {
  const g = p.units.indexOf("golem");
  if (g >= 0) {
    p.units.splice(g, 1);
    events.push({ type: "unitLost", player: p.id, unit: "golem", saved: true });
    return true;
  }
  const s = p.units.indexOf("skret");
  if (s >= 0) {
    p.units.splice(s, 1);
    events.push({ type: "unitLost", player: p.id, unit: "skret", saved: false });
  }
  return false;
}

/** Konec tahu ve vlastním Táboře = +1 život. */
export function campHealAtTurnEnd(state: GameState, p: PlayerState, events: GameEvent[]): void {
  const b = state.board[p.pos]?.building;
  if (b?.kind === "tabor" && b.owner === p.id) heal(p, RULES.camp.campHeal, events);
}
