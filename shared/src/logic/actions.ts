/**
 * Jednotné rozhraní akcí (krok 2.10).
 *
 * Klient posílá serveru `Action`, server zavolá `applyAction` a stav se změní jen tehdy,
 * když je akce podle pravidel platná. `legalActions` vypíše, co hráč teď smí – pro UI i boty.
 */
import type { HexKey } from "../hex.ts";
import type { PileId } from "../content/tiles.ts";
import type { ItemId, SpellId } from "../content/items.ts";
import type { GameState, PlayerId } from "../types.ts";
import { availableAbilities, burn, mirraHeal } from "./abilities.ts";
import { combatReroll, combatRoll, shoot } from "./combat.ts";
import { checkActor, fail, type ActionResult } from "./common.ts";
import { cardOptions, chooseTile, drawPile, legalPiles, placeTile } from "./explore.ts";
import { castSpell, drop, offerTrade, openChest, pickUp, respondTrade, cancelTrade, shrines } from "./inventory.ts";
import { hasSpell } from "./items.ts";
import { legalMoves, move } from "./movement.ts";
import { canRest, rest } from "./rest.ts";
import { endTurn } from "./turns.ts";
import { SPELLS, TREASURES } from "../content/items.ts";
import { RULES } from "../config.ts";
import type { BuildingId, UnitId } from "../content/camp.ts";
import { build, buildOptions, mine, mineTarget, train, trainOptions } from "./camp.ts";

export type Action =
  | { type: "move"; to: HexKey }
  | { type: "drawPile"; pile: PileId }
  | { type: "chooseTile"; index: 0 | 1 }
  | { type: "placeTile"; at: HexKey; rotation: number }
  | { type: "combatRoll"; jiskra?: boolean }
  | { type: "combatReroll"; use: boolean }
  | { type: "shoot"; target: HexKey }
  | { type: "pickUp"; item: ItemId; replace?: ItemId }
  | { type: "drop"; item: ItemId }
  | { type: "openChest"; lockpick?: boolean }
  | { type: "castSpell"; spell: SpellId; target?: HexKey }
  | { type: "burn"; target?: HexKey }
  | { type: "rest" }
  | { type: "mine" }
  | { type: "build"; building: BuildingId }
  | { type: "train"; unit: UnitId }
  | { type: "mirraHeal"; target: PlayerId }
  | { type: "offerTrade"; to: PlayerId; give: ItemId[]; take: ItemId[] }
  | { type: "respondTrade"; accept: boolean }
  | { type: "cancelTrade" }
  | { type: "endTurn" };

export function applyAction(state: GameState, playerId: PlayerId, a: Action): ActionResult {
  switch (a.type) {
    case "move": return move(state, playerId, a.to);
    case "drawPile": return drawPile(state, playerId, a.pile);
    case "chooseTile": return chooseTile(state, playerId, a.index);
    case "placeTile": return placeTile(state, playerId, a.at, a.rotation);
    case "combatRoll": return combatRoll(state, playerId, { jiskra: a.jiskra });
    case "combatReroll": return combatReroll(state, playerId, a.use);
    case "shoot": return shoot(state, playerId, a.target);
    case "pickUp": return pickUp(state, playerId, a.item, a.replace);
    case "drop": return drop(state, playerId, a.item);
    case "openChest": return openChest(state, playerId, { lockpick: a.lockpick });
    case "castSpell": return castSpell(state, playerId, a.spell, a.target);
    case "burn": return burn(state, playerId, a.target);
    case "rest": return rest(state, playerId);
    case "mine": return mine(state, playerId);
    case "build": return build(state, playerId, a.building);
    case "train": return train(state, playerId, a.unit);
    case "mirraHeal": return mirraHeal(state, playerId, a.target);
    case "offerTrade": return offerTrade(state, playerId, a.to, a.give, a.take);
    case "respondTrade": return respondTrade(state, playerId, a.accept);
    case "cancelTrade": return cancelTrade(state, playerId);
    case "endTurn": return endTurn(state, playerId);
    default: return fail("Neznámá akce.");
  }
}

/**
 * Akce, které hráč teď může provést (bez výměn – ty vyžadují volbu předmětů v UI).
 * Pořadí: rozhodnutí → souboj → pohyb/průzkum → předměty → schopnosti → konec tahu.
 */
export function legalActions(state: GameState, playerId: PlayerId): Action[] {
  const turn = state.turn;
  const out: Action[] = [];
  if (state.phase !== "playing") return out;
  if (turn?.trade?.to === playerId) out.push({ type: "respondTrade", accept: true }, { type: "respondTrade", accept: false });
  if (!turn || turn.player !== playerId) return out;
  const p = state.players[playerId];

  const pend = turn.pending;
  if (pend) {
    if (pend.kind === "chooseTile") out.push({ type: "chooseTile", index: 0 }, { type: "chooseTile", index: 1 });
    if (pend.kind === "placeTile") {
      for (const o of cardOptions(state, pend.card, pend)) for (const rotation of o.rotations) out.push({ type: "placeTile", at: o.at, rotation });
    }
    if (pend.kind === "combat") {
      if (pend.stage === "before") {
        out.push({ type: "combatRoll" });
        if (hasSpell(p, "jiskra")) out.push({ type: "combatRoll", jiskra: true });
      } else {
        out.push({ type: "combatReroll", use: true }, { type: "combatReroll", use: false });
      }
    }
    return out;
  }
  if (turn.over || checkActor(state, playerId)) return [{ type: "endTurn" }];

  for (const to of legalMoves(state, playerId).keys()) out.push({ type: "move", to });
  for (const pile of legalPiles(state, playerId).piles) out.push({ type: "drawPile", pile });

  const tile = state.board[p.pos];
  for (const item of new Set(tile.items)) {
    if (item === "key") { if (!p.hasKey) out.push({ type: "pickUp", item }); continue; }
    const kind = TREASURES[item].kind;
    const slot = kind === "weapon" ? p.weapons : kind === "spell" ? p.spells : null;
    if (!slot) continue;
    const limit = kind === "weapon" ? RULES.inventory.weapons : RULES.inventory.spells;
    if (slot.length < limit) out.push({ type: "pickUp", item });
    else for (const replace of new Set<ItemId>(slot)) out.push({ type: "pickUp", item, replace });
  }
  if (tile.chest && p.hasKey && turn.ab >= 1) out.push({ type: "openChest" });
  if (p.curse !== "hands") {
    for (const spell of new Set(p.spells)) {
      if (SPELLS[spell].timing !== "anytime") continue;
      if (spell === "skok") {
        for (const t of shrines(state)) if (t !== p.pos) out.push({ type: "castSpell", spell, target: t });
      } else out.push({ type: "castSpell", spell });
    }
  }
  for (const ab of availableAbilities(state, playerId)) {
    if (ab.kind === "burn") for (const t of ab.targets) out.push({ type: "burn", target: t });
    if (ab.kind === "mirraHeal") for (const t of ab.targets) out.push({ type: "mirraHeal", target: t });
    if (ab.kind === "shoot") for (const t of ab.targets) out.push({ type: "shoot", target: t });
    if (ab.kind === "lockpick") out.push({ type: "openChest", lockpick: true });
  }
  if (mineTarget(state, playerId)) out.push({ type: "mine" });
  for (const building of buildOptions(state, playerId)) out.push({ type: "build", building });
  for (const unit of trainOptions(state, playerId)) out.push({ type: "train", unit });
  if (canRest(state, playerId)) out.push({ type: "rest" });
  out.push({ type: "endTurn" });
  return out;
}
