/**
 * Konec hry a pořadí (pravidla 2).
 */
import { type GameEvent, type GameState, type PlayerId, totalFame } from "../types.ts";

/** Pořadí hráčů podle slávy, pak relikvií, pak životů. */
export function ranking(state: GameState): PlayerId[] {
  return [...state.order].sort((a, b) => compare(state, b, a));
}

function compare(state: GameState, a: PlayerId, b: PlayerId): number {
  const pa = state.players[a];
  const pb = state.players[b];
  return totalFame(pa) - totalFame(pb) || pa.relics.length - pb.relics.length || pa.hp - pb.hp;
}

/** Královna padla – vyhrává nejvíc slávy (při úplné shodě sdílené vítězství). */
export function winGame(state: GameState, lastHit: PlayerId, events: GameEvent[]): void {
  const order = ranking(state);
  const winners = order.filter((id) => compare(state, id, order[0]) === 0);
  state.result = { kind: "win", winners, lastHit };
  state.phase = "ended";
  events.push({ type: "gameOver", result: state.result });
}

/** Sporoměr na maximu – prohrávají všichni. */
export function loseGame(state: GameState, events: GameEvent[]): void {
  if (state.result) return;
  state.result = { kind: "loss" };
  state.phase = "ended";
  events.push({ type: "gameOver", result: state.result });
}
