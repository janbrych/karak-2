/**
 * Spory a Sporoměr (pravidla 5, 10.5). Šíření na konci kola doplní krok 2.10.
 */
import { RULES } from "../config.ts";
import type { HexKey } from "../hex.ts";
import { TILES } from "../content/tiles.ts";
import type { GameEvent, GameState, PlayerState } from "../types.ts";
import { loseGame } from "./endgame.ts";

/** Zvýší Sporoměr. Na maximu hra končí prohrou všech. */
export function addSpore(state: GameState, amount: number, events: GameEvent[]): void {
  if (amount <= 0 || state.result) return;
  state.spore = Math.min(RULES.sporeMax, state.spore + amount);
  if (state.spore >= RULES.sporeMax) loseGame(state, events);
}

/** Zamoří dlaždici (Brána a Svatyně se nikdy nezamoří). Vrací true, když se něco změnilo. */
export function infect(state: GameState, key: HexKey, events: GameEvent[]): boolean {
  const t = state.board[key];
  if (!t || t.infected || TILES[t.def].safe) return false;
  t.infected = true;
  events.push({ type: "infect", pos: key });
  return true;
}

/**
 * Spálí spory na dlaždici: odstraní zamoření, Sporoměr −1,
 * hráč dostane +1 slávy (max. 1× za tah).
 */
export function burnSpores(state: GameState, p: PlayerState, key: HexKey, events: GameEvent[]): boolean {
  const t = state.board[key];
  if (!t?.infected) return false;
  t.infected = false;
  state.spore = Math.max(0, state.spore - 1);
  p.stats.burned++;
  const turn = state.turn;
  if (turn && turn.player === p.id && !turn.burnFameGiven) {
    p.fame.spores += RULES.fame.burn;
    turn.burnFameGiven = true;
  }
  events.push({ type: "burn", player: p.id, pos: key });
  return true;
}
