/** Pomůcky pro testy: ruční stavba desky a hráčů. */
import {
  createGameState, createPlayer, beginTurn, maskOf, hexKey, type Edge, type GameState,
  type HeroId, type HexKey, type TileDefId, type TileState,
} from "../index.ts";

export const K = (q: number, r: number): HexKey => hexKey({ q, r });

/** Položí dlaždici přímo na desku (bez pravidel pokládání). */
export function put(state: GameState, key: HexKey, def: TileDefId, edges: Edge[], extra: Partial<TileState> = {}): TileState {
  const t: TileState = {
    def, openings: maskOf(edges), monster: null, chest: false, items: [], infected: false,
    order: Object.keys(state.board).length, ...extra,
  };
  state.board[key] = t;
  return t;
}

/** Rozehraná hra s hráči (hrdinové v pořadí) a tahem prvního hráče. */
export function playing(heroes: HeroId[], seed = 1): GameState {
  const s = createGameState(seed, Math.max(2, heroes.length));
  heroes.forEach((h, i) => {
    const id = `p${i + 1}`;
    s.players[id] = createPlayer(id, `Hráč ${i + 1}`, i, h);
    s.order.push(id);
  });
  s.phase = "playing";
  s.round = 1;
  beginTurn(s, "p1");
  return s;
}
