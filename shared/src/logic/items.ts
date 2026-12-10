/** Předměty na dílku a kouzlo Lepkavé prsty (pravidla 4.0, kap. 9). */
import { RULES } from "../config.ts";
import { RES_IDS, emptyRes, resTotal } from "../content/city.ts";
import { isAmulet, isSpell, isWeapon, type ItemId } from "../content/items.ts";
import type { GameEvent, GameState, PlayerId } from "../types.ts";
import { canAct, checkActor, fail, ok, pushLog, spendAction, type ActionResult } from "./common.ts";
import { equipAmulet } from "./combat.ts";

export type PickUp = { item: ItemId; replace?: ItemId };

/** Co jde zvednout (případně výměnou za předmět z inventáře). */
export function pickUpOptions(state: GameState, id: PlayerId): PickUp[] {
  if (checkActor(state, id) || !canAct(state.turn!, "pickUp")) return [];
  const p = state.players[id];
  const out: PickUp[] = [];
  for (const item of new Set(state.board[p.pos].items)) {
    if (isWeapon(item)) {
      if (p.weapons.length < RULES.inventory.weapons) out.push({ item });
      else for (const r of new Set(p.weapons)) if (r !== item) out.push({ item, replace: r });
    } else if (isSpell(item)) {
      if (p.spells.length < RULES.inventory.spells) out.push({ item });
      else for (const r of new Set(p.spells)) if (r !== item) out.push({ item, replace: r });
    } else if (isAmulet(item)) {
      out.push(p.amulet ? { item, replace: p.amulet } : { item });
    }
  }
  return out;
}

export function pickUp(state: GameState, id: PlayerId, item: ItemId, replace?: ItemId): ActionResult {
  const opt = pickUpOptions(state, id).find((o) => o.item === item && o.replace === replace);
  if (!opt) return fail(checkActor(state, id) ?? "Tohle teď zvednout nejde.");
  const p = state.players[id];
  const tile = state.board[p.pos];
  spendAction(state.turn!, "pickUp");
  tile.items.splice(tile.items.indexOf(item), 1);
  const events: GameEvent[] = [];
  if (replace) {
    tile.items.push(replace);
    events.push({ type: "item", player: id, item: replace, action: "drop" });
  }
  if (isWeapon(item)) {
    if (replace) p.weapons.splice(p.weapons.indexOf(replace as never), 1);
    p.weapons.push(item);
  } else if (isSpell(item)) {
    if (replace) p.spells.splice(p.spells.indexOf(replace as never), 1);
    p.spells.push(item);
  } else if (isAmulet(item)) {
    equipAmulet(state, p, item);
  }
  events.push({ type: "item", player: id, item, action: "pickup" });
  pushLog(state, events);
  return ok(events);
}

/** Lepkavé prsty: komu jde něco sebrat. */
export function stealTargets(state: GameState, id: PlayerId): PlayerId[] {
  if (checkActor(state, id) || !state.players[id].spells.includes("prsty")) return [];
  return state.order.filter((o) => o !== id && resTotal(state.players[o].res) > 0);
}

export function steal(state: GameState, id: PlayerId, target: PlayerId): ActionResult {
  if (!stealTargets(state, id).includes(target)) return fail(checkActor(state, id) ?? "Sebrat teď nejde.");
  const p = state.players[id];
  const t = state.players[target];
  p.spells.splice(p.spells.indexOf("prsty"), 1);
  const got = emptyRes();
  for (let i = 0; i < 2; i++) {
    const r = [...RES_IDS].sort((a, b) => t.res[b] - t.res[a])[0];
    if (t.res[r] <= 0) break;
    t.res[r]--;
    p.res[r]++;
    got[r]++;
  }
  const events: GameEvent[] = [
    { type: "item", player: id, item: "prsty", action: "use" },
    { type: "steal", player: id, from: target, got },
  ];
  pushLog(state, events);
  return ok(events);
}

