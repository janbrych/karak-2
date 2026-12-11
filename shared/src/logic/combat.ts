/**
 * Bitva (pravidla 4.0, kap. 6).
 *
 * Hráč vybere oddíly a pak hází kostkou hrdiny a kostkami oddílů jednou po druhé (nebo zbytek naráz). Útok = meče + zbraně + jiskry
 * (+ schopnost). Útok ≥ síla skupin(y) = výhra a kořist z rubu žetonů, jinak ústup zpátky.
 * Lebky na kostce hrdiny = zranění, lebka na kostce oddílu = oddíl padl.
 * Dvojitá lebka = bída a mor pro soupeře. Po bitvě tah vždy končí.
 */
import { RULES } from "../config.ts";
import { HERO_FACES, RES_IDS, UNITS, resTotal, emptyRes, type UnitId } from "../content/city.ts";
import { ITEMS, isAmulet, isSpell, isWeapon, type ItemId, type WeaponId } from "../content/items.ts";
import { ARCH_JANTAR, type ArmyToken, type LootId } from "../content/monsters.ts";
import type { HexKey } from "../hex.ts";
import { int } from "../rng.ts";
import type { CombatPending, DieRoll, GameEvent, GameState, PlayerId, PlayerState } from "../types.ts";
import { armyStrength } from "./board.ts";
import { fail, ok, pushLog, spendAction, type ActionResult } from "./common.ts";
import { endGame } from "./score.ts";

/** Síla protivníka na dílku. */
export function enemyStrength(state: GameState, target: HexKey): number {
  if (state.queen.pos === target) return RULES.queen.base + state.queen.guards;
  return armyStrength(state.board[target]?.armies ?? []);
}

export const weaponBonus = (p: PlayerState): number => p.weapons.reduce((s, w) => s + ITEMS[w].bonus, 0);
export const jiskraBonus = (p: PlayerState): number => (p.hero === "zar" ? 2 : 1);

/** Vstup na dílek s příšerami: spotřebuje akci a čeká na hod. */
export function startCombat(state: GameState, _id: PlayerId, target: HexKey): void {
  const turn = state.turn!;
  spendAction(turn);
  turn.pending = {
    kind: "combat", target, boss: state.queen.pos === target, stage: "before",
    use: [], dice: [], jiskry: 0, rerolled: false,
  };
}

const roll = (state: GameState) => int(state.rng, 0, 5);
const faceOf = (d: { unit: UnitId | "hero"; face: number }) => (d.unit === "hero" ? HERO_FACES : UNITS[d.unit].faces)[d.face];

/** Meče na kostkách + bonusy. */
export function attackOf(p: PlayerState, c: CombatPending): number {
  const swords = c.dice.reduce((s, d) => s + faceOf(d).s, 0);
  return swords + weaponBonus(p) + c.jiskry * jiskraBonus(p);
}

function pend(state: GameState, id: PlayerId): CombatPending | null {
  const t = state.turn;
  return t && t.player === id && t.pending?.kind === "combat" ? t.pending : null;
}

/** Možnosti po hodu (jiskra, přehoz). Když žádné nejsou, bitva se hned vyhodnotí. */
export function afterOptions(p: PlayerState, c: CombatPending): { spell: boolean; reroll: boolean } {
  return {
    spell: p.spells.includes("jiskra"),
    reroll: p.hero === "vesna" && !c.rerolled && c.use.length > 0,
  };
}

export function combatRoll(state: GameState, id: PlayerId, use: number[]): ActionResult {
  const c = pend(state, id);
  if (!c || c.stage !== "before") return fail("Teď se nehází.");
  const p = state.players[id];
  const uniq = [...new Set(use)];
  if (uniq.length !== use.length || use.some((i) => !Number.isInteger(i) || i < 0 || i >= p.units.length)) {
    return fail("Neplatný výběr oddílů.");
  }
  c.use = [...uniq].sort((a, b) => a - b);
  c.dice = [];
  c.stage = "rolling";
  return ok();
}

/** Kostky, které se v bitvě hází: hrdina, pak vybrané oddíly. */
export const diceToThrow = (p: PlayerState, c: CombatPending): (UnitId | "hero")[] => ["hero", ...c.use.map((i) => p.units[i])];

/** Hodí další kostkou (hrdina první, pak oddíly), nebo všemi zbývajícími. Po poslední kostce jde bitva dál. */
export function combatThrow(state: GameState, id: PlayerId, all = false): ActionResult {
  const c = pend(state, id);
  if (!c || c.stage !== "rolling") return fail("Teď se nehází.");
  const p = state.players[id];
  const todo = diceToThrow(p, c);
  do c.dice.push({ unit: todo[c.dice.length], face: roll(state) });
  while (all && c.dice.length < todo.length);
  if (c.dice.length < todo.length) return ok();
  c.stage = "after";
  const o = afterOptions(p, c);
  if (!o.spell && !o.reroll) return resolve(state, id);
  return ok();
}

/** Po hodu: seslat Ohnivou jiskru (+1, Žár +2). */
export function combatSpell(state: GameState, id: PlayerId): ActionResult {
  const c = pend(state, id);
  if (!c || c.stage !== "after") return fail("Jiskru jde použít jen po hodu.");
  const p = state.players[id];
  const i = p.spells.indexOf("jiskra");
  if (i < 0) return fail("Nemáš Ohnivou jiskru.");
  p.spells.splice(i, 1);
  c.jiskry++;
  const events: GameEvent[] = [{ type: "item", player: id, item: "jiskra", action: "use" }];
  pushLog(state, events);
  return ok(events);
}

/** Vesna: jednou za bitvu přehodí kostky oddílů. */
export function combatReroll(state: GameState, id: PlayerId): ActionResult {
  const c = pend(state, id);
  const p = state.players[id];
  if (!c || c.stage !== "after" || !afterOptions(p, c).reroll) return fail("Přehodit teď nejde.");
  c.rerolled = true;
  c.dice = c.dice.map((d) => (d.unit === "hero" ? d : { unit: d.unit, face: roll(state) }));
  return ok();
}

export function combatFinish(state: GameState, id: PlayerId): ActionResult {
  const c = pend(state, id);
  if (!c || c.stage !== "after") return fail("Nejdřív hoď kostkami.");
  return resolve(state, id);
}

function resolve(state: GameState, id: PlayerId): ActionResult {
  const turn = state.turn!;
  const c = turn.pending as CombatPending;
  const p = state.players[id];
  const events: GameEvent[] = [];
  const strength = enemyStrength(state, c.target);
  const attack = attackOf(p, c);
  const rolls: DieRoll[] = c.dice.map((d) => ({ ...d, ...faceOf(d) }));

  // lebky: hrdina (Borek −1), Amulet štítu ignoruje 2 (nejdřív u hrdiny, pak u oddílů)
  let heroSkulls = rolls[0].k;
  const doubleSkull = rolls[0].k >= 2;
  if (p.hero === "borek") heroSkulls = Math.max(0, heroSkulls - 1);
  let shield = p.amulet === "stit" ? 2 : 0;
  const ign = Math.min(shield, heroSkulls);
  heroSkulls -= ign;
  shield -= ign;
  const lostIdx: number[] = [];
  rolls.slice(1).forEach((r, j) => {
    if (r.k <= 0) return;
    if (shield > 0) { shield--; return; }
    lostIdx.push(c.use[j]);
  });
  const wounds = heroSkulls + (c.boss ? RULES.queen.extraDamage : 0);
  const lost = lostIdx.map((i) => p.units[i]);
  p.units = p.units.filter((_, i) => !lostIdx.includes(i));
  for (const u of lost) state.stock[u]++;

  const win = attack >= strength;
  events.push({ type: "combat", player: id, target: c.target, boss: c.boss, dice: rolls, attack, strength, result: win ? "win" : "loss", wounds, lost });
  turn.pending = null;
  turn.over = true;

  if (doubleSkull) plague(state, id, events);

  if (win) {
    p.stats.wins++;
    if (c.boss) {
      p.vp += ARCH_JANTAR.vp;
      p.fameBase = RULES.fameMax;
    } else {
      const tile = state.board[c.target];
      const tokens = tile.armies;
      tile.armies = [];
      p.fameBase = Math.max(p.fameBase, Math.min(RULES.fameMax, armyStrength(tokens)));
      p.stats.kills += tokens.length;
      for (const t of tokens) giveLoot(state, p, t, events);
    }
  } else {
    p.stats.losses++;
    if (c.boss && attack > RULES.queen.base && state.queen.guards > 0) {
      state.queen.guards--;
      events.push({ type: "guardDown", player: id, left: state.queen.guards });
    }
    const back = turn.cameFrom ?? p.pos;
    if (back !== p.pos) {
      events.push({ type: "move", player: id, from: p.pos, to: back });
      p.pos = back;
    }
  }

  if (wounds > 0) {
    p.hp = Math.max(0, p.hp - wounds);
    events.push({ type: "damage", player: id, amount: wounds });
    if (p.hp === 0) { p.out = true; p.stats.outs++; events.push({ type: "out", player: id }); }
  }
  if (win && c.boss) {
    events.push({ type: "loot", player: id, loot: "jantar2", monster: "queen" });
    endGame(state, id, events);
  }
  pushLog(state, events);
  return ok(events);
}

/** Kořist z rubu žetonu. Co se nevejde do inventáře, zůstane ležet na dílku. */
export function giveLoot(state: GameState, p: PlayerState, t: ArmyToken, events: GameEvent[]): void {
  const loot: LootId = t.loot;
  let dropped = false;
  if (loot === "vozik") for (const r of RES_IDS) p.res[r]++;
  else if (loot === "jantar") p.vp += 1;
  else if (loot === "jantar2") { p.vp += 2; p.bigStones++; }
  else dropped = !store(state, p, loot);
  events.push({ type: "loot", player: p.id, loot, monster: t.m, ...(dropped ? { dropped } : {}) });
}

/** Uloží předmět do inventáře (slabší zbraň vyhodí). Vrací false, když zůstal ležet. */
export function store(state: GameState, p: PlayerState, item: ItemId): boolean {
  const tile = state.board[p.pos];
  if (isWeapon(item)) {
    if (p.weapons.length < RULES.inventory.weapons) { p.weapons.push(item); return true; }
    const weakest = [...p.weapons].sort((a, b) => ITEMS[a].bonus - ITEMS[b].bonus)[0] as WeaponId;
    if (ITEMS[item].bonus > ITEMS[weakest].bonus) {
      p.weapons.splice(p.weapons.indexOf(weakest), 1, item);
      tile.items.push(weakest);
      return true;
    }
  } else if (isSpell(item)) {
    if (p.spells.length < RULES.inventory.spells) { p.spells.push(item); return true; }
  } else if (isAmulet(item) && !p.amulet) {
    equipAmulet(state, p, item);
    return true;
  }
  tile.items.push(item);
  return false;
}

export function equipAmulet(state: GameState, p: PlayerState, a: import("../content/items.ts").AmuletId | null): void {
  if (p.amulet === "obr") {
    const i = p.units.indexOf("obr");
    if (i >= 0) { p.units.splice(i, 1); state.stock.obr++; }
  }
  p.amulet = a;
  if (a === "obr" && state.stock.obr > 0) { p.units.push("obr"); state.stock.obr--; }
}

/** Bída a mor: nejbohatší soupeř přijde o 1 surovinu od každého druhu, mor padne na jeho město. */
function plague(state: GameState, roller: PlayerId, events: GameEvent[]): void {
  const others = state.order.filter((id) => id !== roller).map((id) => state.players[id]);
  if (!others.length) return;
  const target = [...others].sort((a, b) => resTotal(b.res) - resTotal(a.res) || Number(!!b.city) - Number(!!a.city))[0];
  const lost = emptyRes();
  for (const r of RES_IDS) if (target.res[r] > 0) { target.res[r]--; lost[r] = 1; }
  const city = !!target.city;
  if (city) state.plague = target.id;
  events.push({ type: "plague", player: roller, target: target.id, lost, city });
}

/** Šance na výhru při daném výběru oddílů (pro UI a boty), přesně přes všechny hody. */
export function winChance(p: PlayerState, units: UnitId[], strength: number, jiskry = 0): number {
  const base = weaponBonus(p) + jiskry * jiskraBonus(p);
  return reachChance(["hero", ...units], strength - base);
}

/** Šance uprostřed házení: co už padlo + co ještě můžou dát zbývající kostky. */
export function liveWinChance(p: PlayerState, c: CombatPending, strength: number): number {
  return reachChance(diceToThrow(p, c).slice(c.dice.length), strength - attackOf(p, c));
}

/** Pravděpodobnost, že kostky dají dohromady aspoň `need` mečů. */
function reachChance(dice: (UnitId | "hero")[], need: number): number {
  let dist = new Map<number, number>([[0, 1]]);
  for (const d of dice) {
    const faces = d === "hero" ? HERO_FACES : UNITS[d].faces;
    const next = new Map<number, number>();
    for (const [s, pr] of dist) for (const f of faces) next.set(s + f.s, (next.get(s + f.s) ?? 0) + pr / 6);
    dist = next;
  }
  let win = 0;
  for (const [s, pr] of dist) if (s >= need) win += pr;
  return win;
}

