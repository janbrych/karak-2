/**
 * Předměty a inventář (pravidla 9). Plná správa inventáře (sebrat, zahodit, vyměnit,
 * použít kouzlo mimo souboj) přijde v kroku 2.7 – tady je získání pokladu.
 */
import { RULES } from "../config.ts";
import { TREASURES, WEAPONS, type TreasureId, type WeaponId, type SpellId } from "../content/items.ts";
import type { GameEvent, GameState, PlayerState } from "../types.ts";

/**
 * Hrdina získá poklad. Relikvie = sláva. Zbraň / kouzlo jde do volného slotu,
 * při plném slotu zůstane ležet na dlaždici (hráč si může v kroku 2.7 přeskládat).
 */
export function gainTreasure(state: GameState, p: PlayerState, id: TreasureId, events: GameEvent[]): void {
  const def = TREASURES[id];
  events.push({ type: "item", player: p.id, item: id, action: "gain" });
  if (def.kind === "relic") {
    p.relics.push(def.id);
    p.fame.relics += def.fame;
    return;
  }
  if (def.kind === "weapon" && p.weapons.length < RULES.inventory.weapons) { p.weapons.push(def.id); return; }
  if (def.kind === "spell" && p.spells.length < RULES.inventory.spells) { p.spells.push(def.id); return; }
  state.board[p.pos]?.items.push(id);
  events.push({ type: "item", player: p.id, item: id, action: "drop" });
}

/** Vytáhne poklad ze sáčku (nebo null, když je prázdný). */
export function drawTreasure(state: GameState): TreasureId | null {
  return state.treasureBag.pop() ?? null;
}

export function weaponBonus(weapons: readonly WeaponId[], vsQueen: boolean): number {
  return weapons.reduce((s, w) => s + (vsQueen ? WEAPONS[w].queenBonus : WEAPONS[w].bonus), 0);
}

export function hasSpell(p: PlayerState, spell: SpellId): boolean {
  return p.curse !== "hands" && p.spells.includes(spell);
}

/** Odebere jedno kouzlo z inventáře. */
export function consumeSpell(p: PlayerState, spell: SpellId, events: GameEvent[]): void {
  const i = p.spells.indexOf(spell);
  if (i >= 0) p.spells.splice(i, 1);
  events.push({ type: "item", player: p.id, item: spell, action: "use" });
}
