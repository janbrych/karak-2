/**
 * Balíček, sáček příšer a deska (pravidla 4.0, kap. 3).
 */
import { EDGES, type Edge, type HexKey, hasEdge, hexKey, neighbor, opposite, parseKey, rotateMask } from "../hex.ts";
import { TILES, armiesOnTile, tierCards, type TileCard } from "../content/tiles.ts";
import { MONSTERS, allTokens, type ArmyToken } from "../content/monsters.ts";
import { AMULET_IDS } from "../content/items.ts";
import { shuffle, type RngState } from "../rng.ts";
import type { GameEvent, GameState, TileState } from "../types.ts";
import { START_KEY } from "./common.ts";

export type Board = Record<HexKey, TileState>;

/** Nahoře zamíchaný I. stupeň, pod ním zamíchaný II. stupeň (s doupětem královny). */
export function buildDeck(rng: RngState): TileCard[] {
  return [...shuffle(rng, tierCards(1)), ...shuffle(rng, tierCards(2))];
}

export const buildBag = (rng: RngState): ArmyToken[] => shuffle(rng, allTokens(AMULET_IDS));

export function initialBoard(): Board {
  return { [START_KEY]: { def: "brana", openings: TILES.brana.patterns[0], armies: [], items: [], order: 0 } };
}

/** Dá se projít z `key` přes hranu `e`? (oba dílky existují, ani jeden nemá na hranici rokli) */
export function isConnected(board: Board, key: HexKey, e: Edge): boolean {
  const a = board[key];
  const b = board[hexKey(neighbor(parseKey(key), e))];
  return !!a && !!b && hasEdge(a.openings, e) && hasEdge(b.openings, opposite(e));
}

export function adjacentConnected(board: Board, key: HexKey): HexKey[] {
  return EDGES.filter((e) => isConnected(board, key, e)).map((e) => hexKey(neighbor(parseKey(key), e)));
}

/** Volné hrany dílku, za kterými je neobjevená oblast. */
export function frontierEdges(board: Board, key: HexKey): Edge[] {
  const t = board[key];
  if (!t) return [];
  return EDGES.filter((e) => hasEdge(t.openings, e) && !board[hexKey(neighbor(parseKey(key), e))]);
}

/** Natočení, při kterých má nový dílek volnou hranu zpátky (bez souměrných duplicit). */
export function exploreRotations(card: TileCard, edge: Edge): number[] {
  const back = opposite(edge);
  const seen = new Set<number>();
  const out: number[] = [];
  for (let r = 0; r < 6; r++) {
    const m = rotateMask(card.pattern, r);
    if (!hasEdge(m, back) || seen.has(m)) continue;
    seen.add(m);
    out.push(r);
  }
  return out;
}

export function drawArmies(state: GameState, n: number): ArmyToken[] {
  const out: ArmyToken[] = [];
  for (let i = 0; i < n && state.bag.length; i++) out.push(state.bag.pop()!);
  return out;
}

/** Položí dílek a vytáhne na něj příšery (doupě = královna). */
export function placeTile(state: GameState, pos: HexKey, card: TileCard, rotation: number, events: GameEvent[]): TileState {
  const tile: TileState = {
    def: card.def, openings: rotateMask(card.pattern, rotation), armies: [], items: [],
    order: Object.keys(state.board).length,
  };
  state.board[pos] = tile;
  tile.armies = drawArmies(state, armiesOnTile(card.def));
  if (card.def === "srdce") state.queen.pos = pos;
  if (tile.armies.length) events.push({ type: "armies", pos, tokens: tile.armies.map((t) => ({ ...t })) });
  return tile;
}

export const armyStrength = (tokens: readonly ArmyToken[]): number =>
  tokens.reduce((s, t) => s + MONSTERS[t.m].strength, 0);
