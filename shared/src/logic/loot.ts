/**
 * Losování kořisti z poražené příšery (pravidla 6.3).
 */
import { LOOT, type LootId } from "../content/loot.ts";
import type { MonsterId } from "../content/monsters.ts";
import { shuffle } from "../rng.ts";
import type { GameEvent, GameState, PlayerState } from "../types.ts";
import { heal } from "./health.ts";
import { drawTreasure, gainTreasure } from "./items.ts";

export function buildLootBag(state: GameState): LootId[] {
  const bag: LootId[] = [];
  for (const l of Object.values(LOOT)) for (let i = 0; i < l.count; i++) bag.push(l.id);
  return shuffle(state.rng, bag);
}

/** Vylosuje jeden žeton kořisti a hned ho hrdinovi dá. */
export function takeLoot(state: GameState, p: PlayerState, monster: MonsterId, events: GameEvent[]): LootId {
  if (state.lootBag.length === 0) state.lootBag = buildLootBag(state);
  const loot = state.lootBag.pop()!;
  events.push({ type: "loot", player: p.id, loot, monster });
  switch (loot) {
    case "houby": p.res.houby += 1; break;
    case "krystaly": p.res.krystaly += 1; break;
    case "stava": if (heal(p, 2, events) === 0) p.fame.trophies += 1; break;
    case "klic":
      if (p.hasKey) state.board[p.pos]?.items.push("key");
      else p.hasKey = true;
      break;
    case "poklad": {
      const t = drawTreasure(state);
      if (t) gainTreasure(state, p, t, events);
      else p.res.houby += 1; // sáček pokladů je prázdný
      break;
    }
    case "trofej": p.fame.trophies += 2; break;
  }
  return loot;
}
