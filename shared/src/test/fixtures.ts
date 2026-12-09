/** Pomůcky pro testy: ruční stavba desky a hráčů. */
import {
  createGameState, createPlayer, beginTurn, maskOf, hexKey, d6, type Edge, type GameState,
  type HeroId, type HexKey, type TileDefId, type TileState,
} from "../index.ts";

export const K = (q: number, r: number): HexKey => hexKey({ q, r });

/** Položí dlaždici přímo na desku (bez pravidel pokládání). */
export function put(state: GameState, key: HexKey, def: TileDefId, edges: Edge[], extra: Partial<TileState> = {}): TileState {
  const t: TileState = {
    def, openings: maskOf(edges), monster: null, chest: false, items: [], infected: false, building: null,
    stock: def === "haj" || def === "potok" ? 4 : 0,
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

/** Nastaví seed tak, aby příští hody k6 byly přesně `rolls` (hledá hrubou silou). */
export function forceRolls(state: GameState, rolls: number[]): void {
  for (let seed = 1; seed < 5_000_000; seed++) {
    const r = { seed };
    if (rolls.every((want) => d6(r) === want)) { state.rng.seed = seed; return; }
  }
  throw new Error(`Nenašel jsem seed pro ${rolls}`);
}
