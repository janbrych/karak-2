/**
 * Počítačový hráč: sbírá suroviny, založí město, staví a cvičí, bojuje, když má slušnou šanci,
 * a nakonec jde na královnu. Vždy vrací akci z `legalActions`.
 */
import { BUILDING_IDS, BUILDINGS, RES_IDS, UNITS, resTotal, type BuildingId, type UnitId } from "../content/city.ts";
import { AMULET_IDS, ITEMS } from "../content/items.ts";
import { MONSTERS, allTokens } from "../content/monsters.ts";
import { TILES } from "../content/tiles.ts";
import type { HexKey } from "../hex.ts";
import type { CombatPending, GameState, PlayerId, PlayerState } from "../types.ts";
import { legalActions, type Action } from "./actions.ts";
import { adjacentConnected } from "./board.ts";
import { attackOf, enemyStrength, jiskraBonus, winChance } from "./combat.ts";
import { armySize, fame, START_KEY } from "./common.ts";

export function actorOf(state: GameState): PlayerId | null {
  return state.turn?.player ?? null;
}

/** Šance vyhrát průzkum: průměr přes všechny žetony v sáčku (1 nebo 2 skupiny). */
function exploreChance(p: PlayerState, units: UnitId[], groups: number): number {
  const all = allTokens(AMULET_IDS).map((t) => MONSTERS[t.m].strength);
  if (groups === 1) return all.reduce((s, x) => s + winChance(p, units, x), 0) / all.length;
  let sum = 0;
  for (const a of all) for (const b of all) sum += winChance(p, units, a + b);
  return sum / (all.length * all.length);
}

const BUILD_ORDER: BuildingId[] = ["kasarna", "vez", "strelnice", "staj", "korouhve", "kruh"];
const TRAIN_ORDER: UnitId[] = ["mag", "strelec", "skret"];

export function botChoice(state: GameState, id: PlayerId, rnd: () => number = Math.random): Action | null {
  const acts = legalActions(state, id);
  if (!acts.length) return null;
  const p = state.players[id];
  const turn = state.turn!;
  const find = <T extends Action["type"]>(type: T, test: (a: Extract<Action, { type: T }>) => boolean = () => true) =>
    acts.find((a): a is Extract<Action, { type: T }> => a.type === type && test(a as Extract<Action, { type: T }>));

  // rozhodnutí
  const rot = acts.filter((a) => a.type === "rotateTile");
  if (rot.length) return rot[Math.floor(rnd() * rot.length)];
  if (turn.pending?.kind === "combat") {
    const c = turn.pending as CombatPending;
    if (c.stage === "before") return find("combatRoll", (a) => a.use.length === p.units.length) ?? acts[0];
    if (c.stage === "rolling") return { type: "combatThrow" }; // po jedné – ať ostatní vidí napětí
    const need = enemyStrength(state, c.target) - attackOf(p, c);
    const jiskry = p.spells.filter((s) => s === "jiskra").length;
    if (need > 0 && jiskry * jiskraBonus(p) >= need && find("combatSpell")) return { type: "combatSpell" };
    if (need > 0 && find("combatReroll")) return { type: "combatReroll" };
    return { type: "combatFinish" };
  }

  // volné akce
  const rich = find("steal", (a) => resTotal(state.players[a.target].res) >= 2);
  if (rich) return rich;
  if (turn.over) return { type: "endTurn" };
  const pick = acts.find((a) => a.type === "pickUp" && worthPicking(p, a.item, a.replace));
  if (pick) return pick;

  // léčení
  if (p.hp <= 2) return find("cure") ?? find("heal") ?? stepToward(state, p, [START_KEY], acts) ?? { type: "endTurn" };

  // město
  if (p.city === p.pos) {
    for (const b of BUILD_ORDER) { const a = find("build", (x) => x.building === b); if (a) return a; }
    for (const u of TRAIN_ORDER) { const a = find("train", (x) => x.unit === u); if (a) return a; }
  }
  const city = find("city");
  if (city && Object.keys(TILES[state.board[p.pos].def].res).length >= 1) return city;

  // bitva / průzkum s dobrou šancí
  const units = p.units;
  const fight = acts.filter((a): a is Extract<Action, { type: "move" }> => a.type === "move")
    .filter((a) => state.board[a.to].armies.length || state.queen.pos === a.to)
    .map((a) => ({ a, ch: winChance(p, units, enemyStrength(state, a.to)) }))
    .sort((x, y) => y.ch - x.ch)[0];
  const queenTarget = fight && state.queen.pos === fight.a.to;
  if (fight && (fight.ch >= 0.55 || (queenTarget && fight.ch >= 0.3))) return fight.a;

  const tier = state.deck[0] ? TILES[state.deck[0].def].tier : 1;
  const exploreCh = exploreChance(p, units, tier === 2 ? 2 : 1);
  const ex = acts.filter((a) => a.type === "explore");
  if (ex.length && exploreCh >= 0.45) return ex[Math.floor(rnd() * ex.length)];

  const gather = find("gather");
  if (gather && useful(p, state.board[p.pos].def)) return gather;

  // domů stavět, když je z čeho
  if (p.city && p.city !== p.pos && wantsHome(state, p)) {
    const s = stepToward(state, p, [p.city], acts);
    if (s) return s;
  }
  // za surovinami / k hranici mapy / na slabé příšery
  const goals = (Object.keys(state.board) as HexKey[]).filter((k) => {
    const t = state.board[k];
    if (t.armies.length || state.queen.pos === k) return winChance(p, units, enemyStrength(state, k)) >= 0.55;
    return useful(p, t.def) && !turn.gathered.includes(k) && !Object.values(state.players).some((o) => o.city === k);
  });
  const s = stepToward(state, p, goals, acts);
  if (s) return s;
  if (ex.length && exploreCh >= 0.25) return ex[0];
  // nic lepšího: zkusit nejslabší dosažitelnou skupinu, nebo se aspoň vyléčit
  if (fight && fight.ch >= 0.3) return fight.a;
  const weak = (Object.keys(state.board) as HexKey[]).filter((k) => state.board[k].armies.length && winChance(p, units, enemyStrength(state, k)) >= 0.3);
  const w = stepToward(state, p, weak, acts);
  if (w && p.hp >= 3) return w;
  if (ex.length && p.hp >= 4) return ex[0];
  return find("heal") ?? { type: "endTurn" };
}

/** Vyplatí se tu sbírat? (aspoň jedna surovina, které má bot málo) */
function useful(p: PlayerState, def: keyof typeof TILES): boolean {
  return (Object.keys(TILES[def].res) as (keyof PlayerState["res"])[]).some((r) => p.res[r] < 4);
}

function worthPicking(p: PlayerState, item: string, replace?: string): boolean {
  if (!replace) return true;
  const a = ITEMS[item as keyof typeof ITEMS];
  const b = ITEMS[replace as keyof typeof ITEMS];
  return a.kind === "weapon" && a.bonus > b.bonus;
}

function wantsHome(state: GameState, p: PlayerState): boolean {
  const canBuild = BUILDING_IDS.some((b) => !p.built.includes(b) && RES_IDS.every((r) => p.res[r] >= BUILDINGS[b].cost[r]));
  const canTrain = armySize(p) < fame(p) && TRAIN_ORDER.some((u) => p.built.includes(UNITS[u].building!) && p.res[UNITS[u].pay!] > 0) && state.plague !== p.id;
  return canBuild || canTrain;
}

/** Krok po nejkratší cestě k nejbližšímu cíli (BFS přes průchozí dílky bez příšer). */
function stepToward(state: GameState, p: PlayerState, goals: HexKey[], acts: Action[]): Action | null {
  const goal = new Set(goals);
  goal.delete(p.pos);
  if (!goal.size) return null;
  const prev = new Map<HexKey, HexKey>();
  const queue: HexKey[] = [p.pos];
  const seen = new Set<HexKey>([p.pos]);
  let hit: HexKey | null = null;
  while (queue.length && !hit) {
    const k = queue.shift()!;
    for (const n of adjacentConnected(state.board, k)) {
      if (seen.has(n)) continue;
      seen.add(n);
      prev.set(n, k);
      if (goal.has(n)) { hit = n; break; }
      if (!state.board[n].armies.length && state.queen.pos !== n) queue.push(n);
    }
  }
  if (!hit) return null;
  let step = hit;
  while (prev.get(step) !== p.pos) step = prev.get(step)!;
  return acts.find((a) => a.type === "move" && a.to === step) ?? null;
}

