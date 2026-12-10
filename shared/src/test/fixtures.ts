/** Pomůcky pro testy: ruční stavba desky a hráčů. */
import {
  createGameState, createPlayer, beginTurn, maskOf, hexKey, type ArmyToken, type Edge, type GameState,
  type HeroId, type HexKey, type TileDefId, type TileState,
} from "../index.ts";

export const K = (q: number, r: number): HexKey => hexKey({ q, r });
export const ALL: Edge[] = [0, 1, 2, 3, 4, 5];

/** Položí dílek přímo na desku (bez pravidel pokládání). */
export function put(state: GameState, key: HexKey, def: TileDefId, edges: Edge[] = ALL, extra: Partial<TileState> = {}): TileState {
  const t: TileState = { def, openings: maskOf(edges), armies: [], items: [], order: Object.keys(state.board).length, ...extra };
  state.board[key] = t;
  return t;
}

export const army = (m: ArmyToken["m"], loot: ArmyToken["loot"] = "jantar"): ArmyToken => ({ m, loot });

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

/** Nastaví seed tak, aby příští hody (indexy stěn 0–5) byly přesně `faces`. */
export function forceFaces(state: GameState, faces: number[]): void {
  for (let seed = 1; seed < 20_000_000; seed++) {
    const r = { seed };
    const ok = faces.every((want) => {
      let t = (r.seed = (r.seed + 0x6d2b79f5) | 0);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * 6) === want;
    });
    if (ok) { state.rng.seed = seed; return; }
  }
  throw new Error(`Nenašel jsem seed pro ${faces}`);
}
