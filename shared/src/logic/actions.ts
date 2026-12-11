/**
 * Jednotné rozhraní akcí. Klient pošle `Action`, server zavolá `applyAction`;
 * `legalActions` vypíše, co hráč teď smí (pro UI i boty).
 */
import type { Edge, HexKey } from "../hex.ts";
import type { BuildingId, UnitId } from "../content/city.ts";
import type { ItemId } from "../content/items.ts";
import type { GameState, PlayerId } from "../types.ts";
import { afterOptions, combatFinish, combatReroll, combatRoll, combatSpell, combatThrow } from "./combat.ts";
import { checkActor, fail, type ActionResult } from "./common.ts";
import { explore, legalExploreEdges, legalMoves, move, rotateTile } from "./move.ts";
import {
  build, buildOptions, canCure, canFoundCity, canGather, canHeal, cure, dismiss, dismissOptions, foundCity, gather, heal, train, trainOptions,
} from "./city.ts";
import { pickUp, pickUpOptions, steal, stealTargets } from "./items.ts";
import { endTurn } from "./turn.ts";

export type Action =
  | { type: "move"; to: HexKey }
  | { type: "explore"; edge: Edge }
  | { type: "rotateTile"; rotation: number }
  | { type: "combatRoll"; use: number[] }
  | { type: "combatThrow"; all?: boolean }
  | { type: "combatSpell" }
  | { type: "combatReroll" }
  | { type: "combatFinish" }
  | { type: "heal" }
  | { type: "cure" }
  | { type: "gather" }
  | { type: "city" }
  | { type: "build"; building: BuildingId }
  | { type: "train"; unit: UnitId }
  | { type: "dismiss"; unit: UnitId }
  | { type: "pickUp"; item: ItemId; replace?: ItemId }
  | { type: "steal"; target: PlayerId }
  | { type: "endTurn" };

export function applyAction(state: GameState, id: PlayerId, a: Action): ActionResult {
  switch (a.type) {
    case "move": return move(state, id, a.to);
    case "explore": return explore(state, id, a.edge);
    case "rotateTile": return rotateTile(state, id, a.rotation);
    case "combatRoll": return combatRoll(state, id, a.use);
    case "combatThrow": return combatThrow(state, id, !!a.all);
    case "combatSpell": return combatSpell(state, id);
    case "combatReroll": return combatReroll(state, id);
    case "combatFinish": return combatFinish(state, id);
    case "heal": return heal(state, id);
    case "cure": return cure(state, id);
    case "gather": return gather(state, id);
    case "city": return foundCity(state, id);
    case "build": return build(state, id, a.building);
    case "train": return train(state, id, a.unit);
    case "dismiss": return dismiss(state, id, a.unit);
    case "pickUp": return pickUp(state, id, a.item, a.replace);
    case "steal": return steal(state, id, a.target);
    case "endTurn": return endTurn(state, id);
    default: return fail("Neznámá akce.");
  }
}

export function legalActions(state: GameState, id: PlayerId): Action[] {
  const out: Action[] = [];
  const turn = state.turn;
  if (state.phase !== "playing" || !turn || turn.player !== id) return out;
  const p = state.players[id];
  const pend = turn.pending;
  if (pend?.kind === "rotateTile") {
    for (const rotation of pend.allowedRotations) out.push({ type: "rotateTile", rotation });
    return out;
  }
  if (pend?.kind === "combat") {
    if (pend.stage === "before") {
      out.push({ type: "combatRoll", use: p.units.map((_, i) => i) });
      if (p.units.length) out.push({ type: "combatRoll", use: [] });
    } else if (pend.stage === "rolling") {
      out.push({ type: "combatThrow" });
      if (pend.dice.length < pend.use.length) out.push({ type: "combatThrow", all: true });
    } else {
      const o = afterOptions(p, pend);
      if (o.spell) out.push({ type: "combatSpell" });
      if (o.reroll) out.push({ type: "combatReroll" });
      out.push({ type: "combatFinish" });
    }
    return out;
  }
  if (turn.over || checkActor(state, id)) {
    for (const target of stealTargets(state, id)) out.push({ type: "steal", target });
    out.push({ type: "endTurn" });
    return out;
  }
  for (const to of legalMoves(state, id)) out.push({ type: "move", to });
  for (const edge of legalExploreEdges(state, id)) out.push({ type: "explore", edge });
  if (canGather(state, id)) out.push({ type: "gather" });
  if (canFoundCity(state, id)) out.push({ type: "city" });
  for (const building of buildOptions(state, id)) out.push({ type: "build", building });
  for (const unit of trainOptions(state, id)) out.push({ type: "train", unit });
  for (const unit of dismissOptions(state, id)) out.push({ type: "dismiss", unit });
  for (const o of pickUpOptions(state, id)) out.push({ type: "pickUp", ...o });
  if (canHeal(state, id)) out.push({ type: "heal" });
  if (canCure(state, id)) out.push({ type: "cure" });
  for (const target of stealTargets(state, id)) out.push({ type: "steal", target });
  out.push({ type: "endTurn" });
  return out;
}
