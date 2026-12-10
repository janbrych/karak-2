/** Body, pořadí a konec hry (pravidla 4.0, kap. 2). */
import type { GameEvent, GameState, PlayerId } from "../types.ts";

/** Pořadí: víc bodů, pak víc velkých jantarů. */
export function ranking(state: Pick<GameState, "order" | "players">): PlayerId[] {
  return [...state.order].sort((a, b) => compare(state, b, a));
}

function compare(state: Pick<GameState, "players">, a: PlayerId, b: PlayerId): number {
  const pa = state.players[a];
  const pb = state.players[b];
  return pa.vp - pb.vp || pa.bigStones - pb.bigStones;
}

export function endGame(state: GameState, lastHit: PlayerId | null, events: GameEvent[]): void {
  if (state.result) return;
  const order = ranking(state);
  const winners = order.filter((id) => compare(state, id, order[0]) === 0);
  state.result = { kind: "win", winners, lastHit };
  state.phase = "ended";
  state.turn = null;
  events.push({ type: "gameOver", result: state.result });
}
