/**
 * Pohyb a průzkum (pravidla 4.0, kap. 4.2 a 4.3).
 *
 * Krok na sousední dílek (bez rokle). Krok do neobjevené oblasti = průzkum: vytáhne se
 * vrchní dílek, hráč ho natočí (musí mít volnou hranu zpátky), hrdina na něj vstoupí
 * a hned bojuje s příšerami, které se tam objeví. Vstup na dílek s příšerami = bitva.
 */
import { type Edge, type HexKey, hexKey, neighbor, parseKey } from "../hex.ts";
import type { GameEvent, GameState, PlayerId } from "../types.ts";
import { adjacentConnected, exploreRotations, frontierEdges, placeTile } from "./board.ts";
import { canStep, checkActor, fail, ok, pushLog, takeStep, type ActionResult } from "./common.ts";
import { startCombat } from "./combat.ts";

/** Kam se hrdina smí pohnout (sousedé + Houbový kruh). */
export function legalMoves(state: GameState, id: PlayerId): HexKey[] {
  if (checkActor(state, id)) return [];
  const turn = state.turn!;
  const p = state.players[id];
  if (!canStep(turn, p)) return [];
  const out = new Set(adjacentConnected(state.board, p.pos));
  if (p.built.includes("kruh") && !turn.portalUsed && p.city) {
    if (p.pos === p.city) for (const k of Object.keys(state.board) as HexKey[]) out.add(k);
    else out.add(p.city);
  }
  out.delete(p.pos);
  return [...out];
}

export function move(state: GameState, id: PlayerId, to: HexKey): ActionResult {
  const err = checkActor(state, id);
  if (err) return fail(err);
  if (!legalMoves(state, id).includes(to)) return fail("Sem se pohnout nemůžeš.");
  const turn = state.turn!;
  const p = state.players[id];
  const adjacent = adjacentConnected(state.board, p.pos).includes(to);
  if (!adjacent) turn.portalUsed = true;
  takeStep(turn, p);
  const from = p.pos;
  turn.cameFrom = from;
  p.pos = to;
  const events: GameEvent[] = [{ type: "move", player: id, from, to }];
  const tile = state.board[to];
  if (tile.armies.length || state.queen.pos === to) startCombat(state, id, to);
  pushLog(state, events);
  return ok(events);
}

export function legalExploreEdges(state: GameState, id: PlayerId): Edge[] {
  if (checkActor(state, id) || !state.deck.length) return [];
  const turn = state.turn!;
  const p = state.players[id];
  if (!canStep(turn, p)) return [];
  return frontierEdges(state.board, p.pos);
}

export function explore(state: GameState, id: PlayerId, edge: Edge): ActionResult {
  const err = checkActor(state, id);
  if (err) return fail(err);
  if (!legalExploreEdges(state, id).includes(edge)) return fail("Tudy prozkoumávat nejde.");
  const turn = state.turn!;
  const p = state.players[id];
  takeStep(turn, p);
  const card = state.deck.shift()!;
  const info = { from: p.pos, edge, pos: hexKey(neighbor(parseKey(p.pos), edge)) };
  const rotations = exploreRotations(card, edge);
  if (rotations.length === 1) return finishExplore(state, id, card, rotations[0], info);
  turn.pending = { kind: "rotateTile", card, allowedRotations: rotations, ...info };
  return ok();
}

export function rotateTile(state: GameState, id: PlayerId, rotation: number): ActionResult {
  const turn = state.turn;
  if (!turn || turn.player !== id || turn.pending?.kind !== "rotateTile") return fail("Teď nepokládáš dílek.");
  const pend = turn.pending;
  if (!pend.allowedRotations.includes(rotation)) return fail("Takhle dílek nenavazuje.");
  turn.pending = null;
  return finishExplore(state, id, pend.card, rotation, pend);
}

function finishExplore(
  state: GameState, id: PlayerId, card: import("../content/tiles.ts").TileCard, rotation: number,
  info: { from: HexKey; edge: Edge; pos: HexKey },
): ActionResult {
  const turn = state.turn!;
  const p = state.players[id];
  const events: GameEvent[] = [{ type: "explore", player: id, pos: info.pos, tile: card.def }];
  const tile = placeTile(state, info.pos, card, rotation, events);
  events.push({ type: "move", player: id, from: info.from, to: info.pos });
  p.pos = info.pos;
  p.stats.explored++;
  turn.cameFrom = info.from;
  if (tile.armies.length || state.queen.pos === info.pos) startCombat(state, id, info.pos);
  pushLog(state, events);
  return ok(events);
}
