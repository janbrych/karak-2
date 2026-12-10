/**
 * Akce na mapě a ve městě (pravidla 4.0, kap. 7 a 8): léčení, sběr surovin, založení města,
 * stavba budov, nábor oddílů, propuštění oddílu a vymýcení moru v Bráně.
 */
import { RULES } from "../config.ts";
import { HERO_HP } from "../content/heroes.ts";
import { BUILDINGS, BUILDING_IDS, CITY_COST, RES_IDS, UNITS, UNIT_IDS, emptyRes, type BuildingId, type Cost, type ResId, type UnitId } from "../content/city.ts";
import { TILES, hasResources } from "../content/tiles.ts";
import type { GameEvent, GameState, PlayerId, PlayerState } from "../types.ts";
import { START_KEY, armySize, canAct, checkActor, cityOwnerAt, fail, fame, heroesAt, ok, pushLog, spendAction, type ActionResult } from "./common.ts";

const afford = (p: PlayerState, c: Cost) => RES_IDS.every((r) => p.res[r] >= c[r]);
const pay = (p: PlayerState, c: Cost) => { for (const r of RES_IDS) p.res[r] -= c[r]; };

function done(state: GameState, events: GameEvent[]): ActionResult {
  pushLog(state, events);
  return ok(events);
}

// ---------------------------------------------------------------- léčení
export function canHeal(state: GameState, id: PlayerId): boolean {
  if (checkActor(state, id)) return false;
  return canAct(state.turn!) && state.players[id].hp < HERO_HP;
}

export function heal(state: GameState, id: PlayerId): ActionResult {
  if (!canHeal(state, id)) return fail(checkActor(state, id) ?? "Léčit se teď nemůžeš.");
  const p = state.players[id];
  spendAction(state.turn!);
  const amount = Math.min(HERO_HP - p.hp, p.hero === "mirra" ? HERO_HP : RULES.heal);
  p.hp += amount;
  return done(state, [{ type: "heal", player: id, amount }]);
}

/** V Bráně: plné životy a pryč s morem. */
export function canCure(state: GameState, id: PlayerId): boolean {
  if (checkActor(state, id)) return false;
  const p = state.players[id];
  return p.pos === START_KEY && canAct(state.turn!) && (p.hp < HERO_HP || state.plague === id);
}

export function cure(state: GameState, id: PlayerId): ActionResult {
  if (!canCure(state, id)) return fail(checkActor(state, id) ?? "Tohle jde jen ve Staré bráně.");
  const p = state.players[id];
  spendAction(state.turn!);
  const events: GameEvent[] = [];
  if (p.hp < HERO_HP) { events.push({ type: "heal", player: id, amount: HERO_HP - p.hp }); p.hp = HERO_HP; }
  if (state.plague === id) state.plague = null;
  events.push({ type: "cure", player: id });
  return done(state, events);
}

// ---------------------------------------------------------------- suroviny
export function canGather(state: GameState, id: PlayerId): boolean {
  if (checkActor(state, id)) return false;
  const turn = state.turn!;
  const p = state.players[id];
  const tile = state.board[p.pos];
  return canAct(turn) && hasResources(tile.def) && !tile.armies.length && !cityOwnerAt(state, p.pos)
    && !turn.gathered.includes(p.pos);
}

export function gather(state: GameState, id: PlayerId): ActionResult {
  if (!canGather(state, id)) return fail(checkActor(state, id) ?? "Tady teď sbírat nejde.");
  const turn = state.turn!;
  const p = state.players[id];
  spendAction(turn);
  turn.gathered.push(p.pos);
  const got = emptyRes();
  const res = TILES[state.board[p.pos].def].res;
  for (const r of Object.keys(res) as ResId[]) got[r] += res[r]!;
  const first = Object.keys(res)[0] as ResId;
  if (p.amulet === "hojnost") got[first]++;
  if (p.hero === "kamenec") got[first]++;
  for (const r of RES_IDS) p.res[r] += got[r];
  return done(state, [{ type: "gather", player: id, pos: p.pos, got }]);
}

// ---------------------------------------------------------------- město
export function canFoundCity(state: GameState, id: PlayerId): boolean {
  if (checkActor(state, id)) return false;
  const p = state.players[id];
  const tile = state.board[p.pos];
  return canAct(state.turn!) && !p.city && afford(p, CITY_COST) && TILES[tile.def].tier > 0 && tile.def !== "srdce"
    && !tile.armies.length && !cityOwnerAt(state, p.pos) && heroesAt(state, p.pos, id).length === 0;
}

export function foundCity(state: GameState, id: PlayerId): ActionResult {
  if (!canFoundCity(state, id)) return fail(checkActor(state, id) ?? "Tady město založit nejde.");
  const p = state.players[id];
  spendAction(state.turn!);
  pay(p, CITY_COST);
  p.city = p.pos;
  return done(state, [{ type: "city", player: id, pos: p.pos }]);
}

const inOwnCity = (p: PlayerState) => !!p.city && p.pos === p.city;

export function buildOptions(state: GameState, id: PlayerId): BuildingId[] {
  if (checkActor(state, id)) return [];
  const p = state.players[id];
  if (!inOwnCity(p) || !canAct(state.turn!, "build")) return [];
  return BUILDING_IDS.filter((b) => !p.built.includes(b) && afford(p, BUILDINGS[b].cost));
}

export function build(state: GameState, id: PlayerId, b: BuildingId): ActionResult {
  if (!buildOptions(state, id).includes(b)) return fail(checkActor(state, id) ?? "Tuhle budovu teď postavit nejde.");
  const p = state.players[id];
  const turn = state.turn!;
  spendAction(turn, "build");
  pay(p, BUILDINGS[b].cost);
  p.built.push(b);
  if (b === "staj") turn.actions++;
  return done(state, [{ type: "build", player: id, building: b }]);
}

export function trainOptions(state: GameState, id: PlayerId): UnitId[] {
  if (checkActor(state, id)) return [];
  const p = state.players[id];
  if (!inOwnCity(p) || state.plague === id || !canAct(state.turn!, "train") || armySize(p) >= fame(p)) return [];
  return UNIT_IDS.filter((u) => {
    const d = UNITS[u];
    return d.building && d.pay && p.built.includes(d.building) && state.stock[u] > 0 && p.res[d.pay] > 0;
  });
}

export function train(state: GameState, id: PlayerId, u: UnitId): ActionResult {
  if (!trainOptions(state, id).includes(u)) return fail(checkActor(state, id) ?? "Tenhle oddíl teď vycvičit nejde.");
  const p = state.players[id];
  spendAction(state.turn!, "train");
  p.res[UNITS[u].pay!]--;
  state.stock[u]--;
  p.units.push(u);
  return done(state, [{ type: "train", player: id, unit: u }]);
}

/** Propustit oddíl (ve vlastním městě, bez akce) – udělá místo pro jiný druh. */
export function dismissOptions(state: GameState, id: PlayerId): UnitId[] {
  if (checkActor(state, id)) return [];
  const p = state.players[id];
  if (!inOwnCity(p)) return [];
  return UNIT_IDS.filter((u) => u !== "obr" && p.units.includes(u));
}

export function dismiss(state: GameState, id: PlayerId, u: UnitId): ActionResult {
  if (!dismissOptions(state, id).includes(u)) return fail(checkActor(state, id) ?? "Propustit teď nejde.");
  const p = state.players[id];
  p.units.splice(p.units.indexOf(u), 1);
  state.stock[u]++;
  return done(state, [{ type: "dismiss", player: id, unit: u }]);
}
