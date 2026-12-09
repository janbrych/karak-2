/**
 * Životy, jed, kletby, pád (pravidla 11). Akce léčení (odpočinek, Odvar) doplní krok 2.9.
 */
import { RULES } from "../config.ts";
import { TILES } from "../content/tiles.ts";
import type { HexKey } from "../hex.ts";
import { pick } from "../rng.ts";
import type { Curse, GameEvent, GameState, PlayerState } from "../types.ts";
import { START_KEY, adjacentConnected, portalTargets } from "./board.ts";
import { addSpore } from "./spores.ts";

const CURSE_LIST: Curse[] = ["roots", "hands", "mist"];

/** Ubere životy. Na 0 hrdina padne. */
export function damage(state: GameState, p: PlayerState, amount: number, reason: string, events: GameEvent[]): void {
  if (amount <= 0) return;
  p.hp = Math.max(0, p.hp - amount);
  events.push({ type: "damage", player: p.id, amount, reason });
  if (p.hp === 0) fall(state, p, events);
}

export function heal(p: PlayerState, amount: number, events: GameEvent[]): number {
  const healed = Math.min(amount, p.maxHp - p.hp);
  if (healed > 0) {
    p.hp += healed;
    events.push({ type: "heal", player: p.id, amount: healed });
  }
  return healed;
}

/** Přidá žeton jedu. Místo 4. jedu dostane hrdina náhodnou kletbu. */
export function addPoison(state: GameState, p: PlayerState, events: GameEvent[]): void {
  if (p.poison >= RULES.maxPoison) {
    const curse = pick(state.rng, CURSE_LIST);
    p.curse = curse;
    events.push({ type: "curse", player: p.id, curse });
    return;
  }
  p.poison++;
  events.push({ type: "poison", player: p.id, total: p.poison });
}

/** Nejbližší objevená Svatyně nebo Brána (po propojených dlaždicích, příšery neblokují). */
export function nearestSafe(state: GameState, from: HexKey): HexKey {
  const seen = new Set<HexKey>([from]);
  const queue: HexKey[] = [from];
  while (queue.length) {
    const cur = queue.shift()!;
    const def = state.board[cur]?.def;
    if (def && TILES[def].safe) return cur;
    for (const n of [...adjacentConnected(state.board, cur), ...portalTargets(state.board, cur)]) {
      if (!seen.has(n)) { seen.add(n); queue.push(n); }
    }
  }
  return START_KEY;
}

/** Tábor hráče (bez importu z camp.ts – ten importuje odsud). */
function campOf(state: GameState, id: string): HexKey | null {
  for (const [key, t] of Object.entries(state.board)) if (t.building?.kind === "tabor" && t.building.owner === id) return key as HexKey;
  return null;
}

/**
 * Pád na 0 životů (11.6): kouzla a klíč zůstanou na dlaždici, kde hrdina stojí,
 * přesun do vlastního Tábora nebo na nejbližší Svatyni / Bránu, družina se rozuteče, polovina životů, bez jedu a kletby,
 * omráčení, Sporoměr +1.
 */
export function fall(state: GameState, p: PlayerState, events: GameEvent[]): void {
  const here = state.board[p.pos];
  if (here) {
    here.items.push(...p.spells);
    if (p.hasKey) here.items.push("key");
  }
  p.spells = [];
  p.hasKey = false;
  // družina se rozuteče, probouzí se ve vlastním Táboře (pravidla 15), jinak u nejbližší Svatyně / Brány
  p.units = [];
  p.pos = campOf(state, p.id) ?? nearestSafe(state, p.pos);
  p.hp = Math.ceil(p.maxHp / 2);
  p.poison = 0;
  p.curse = null;
  p.stunned = true;
  p.stats.falls++;
  events.push({ type: "fall", player: p.id, respawn: p.pos });
  addSpore(state, 1, events);
}
