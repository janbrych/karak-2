/**
 * Veřejný pohled na stav hry (krok 3.4).
 *
 * Server drží úplný `GameState`, ale klientům posílá jen to, co smí vidět všichni:
 * bez pořadí balíčku dlaždic, sáčku příšer, sáčku pokladů a stavu generátoru náhody
 * (jinak by šlo předpovědět, co padne). Z balíčků se posílá jen počet zbývajících karet.
 */
import type { HexKey } from "./hex.ts";
import { PILE_IDS, type PileId, type TileCard } from "./content/tiles.ts";
import type { GameEvent, GameResult, GameState, PendingChoice, PlayerState, TileState, TradeOffer, TurnState } from "./types.ts";

/** Kupka v pohledu klienta: kolik v ní zbývá a vrchní dvě karty (druhou smí vzít Kamenec). */
export type PileView = { left: number; top: TileCard[] };

export type PublicGame = Omit<GameState, "piles" | "monsterBag" | "treasureBag" | "rng"> & {
  deckLeft: number;
  piles: Record<PileId, PileView>;
  monstersLeft: number;
  treasuresLeft: number;
};

/** Úplný stav → veřejný pohled (hluboká kopie, bez tajných částí). */
export function publicView(g: GameState): PublicGame {
  const { piles, monsterBag, treasureBag, rng: _rng, ...rest } = g;
  return structuredClone({
    ...rest,
    deckLeft: PILE_IDS.reduce((n, p) => n + piles[p].length, 0),
    piles: pileViews(piles),
    monstersLeft: monsterBag.length,
    treasuresLeft: treasureBag.length,
  });
}

export function pileViews(piles: Record<PileId, TileCard[]>): Record<PileId, PileView> {
  return Object.fromEntries(PILE_IDS.map((p) => [p, { left: piles[p].length, top: piles[p].slice(0, 2) }])) as Record<PileId, PileView>;
}

// ------------------------------------------------------------------ přenos
/*
 * Na síti je stav uložen v Colyseus Schema (server/src/sync.ts). Schema nezná `null`
 * ani sjednocené typy, proto:
 *   - chybějící text = "" (hero, curse, monster, pozice královny, cameFrom, budova jako "druh|hráč"),
 *   - složitější a méně častá data jako JSON text (pending, trade, result, log).
 * `fromWire` z toho poskládá zpět přesně `PublicGame`.
 */

export type WirePlayer = Omit<PlayerState, "hero" | "curse"> & { hero: string; curse: string };
export type WireTile = Omit<TileState, "monster" | "building"> & { monster: string; building: string };
export type WireTurn = Omit<TurnState, "cameFrom" | "pending" | "trade"> & { cameFrom: string; pending: string; trade: string };
export type WireGame = Omit<PublicGame, "players" | "board" | "turn" | "queen" | "result" | "log" | "piles"> & {
  /** Kupky jako JSON text (malé, mění se jednou za průzkum). */
  piles: string;
  players: Record<string, WirePlayer>;
  board: Record<string, WireTile>;
  turn?: WireTurn;
  queen: { hp: number; pos: string };
  result: string;
  log: string[];
};

/** Budova na síti: "druh|hráč" nebo "". */
export const buildingToWire = (b: TileState["building"]): string => (b ? `${b.kind}|${b.owner}` : "");
function buildingFromWire(s: string | undefined): TileState["building"] {
  if (!s) return null;
  const i = s.indexOf("|");
  return { kind: s.slice(0, i) as NonNullable<TileState["building"]>["kind"], owner: s.slice(i + 1) };
}

const orNull = <T>(s: string | undefined): T | null => (s ? (s as T) : null);
const json = <T>(s: string | undefined): T | null => (s ? (JSON.parse(s) as T) : null);

export function toWireTurn(t: TurnState): WireTurn {
  return {
    ...t,
    cameFrom: t.cameFrom ?? "",
    pending: t.pending ? JSON.stringify(t.pending) : "",
    trade: t.trade ? JSON.stringify(t.trade) : "",
  };
}

/** JSON ze Schema (`state.game.toJSON()`) → veřejný pohled. */
export function fromWire(w: WireGame): PublicGame {
  const players: PublicGame["players"] = {};
  for (const [id, p] of Object.entries(w.players ?? {})) {
    players[id] = {
      ...p,
      hero: orNull(p.hero),
      curse: orNull(p.curse),
      weapons: [...(p.weapons ?? [])],
      spells: [...(p.spells ?? [])],
      relics: [...(p.relics ?? [])],
      trophies: [...(p.trophies ?? [])],
      res: { houby: p.res?.houby ?? 0, krystaly: p.res?.krystaly ?? 0 },
      units: [...(p.units ?? [])],
      built: [...(p.built ?? [])],
      fame: { ...p.fame },
      stats: { ...p.stats },
    };
  }
  const board: PublicGame["board"] = {};
  for (const [key, t] of Object.entries(w.board ?? {})) {
    board[key as HexKey] = { ...t, monster: orNull(t.monster), items: [...(t.items ?? [])], building: buildingFromWire(t.building) };
  }
  const turn: TurnState | null = w.turn?.player
    ? {
        ...w.turn,
        cameFrom: orNull(w.turn.cameFrom),
        pending: json<PendingChoice>(w.turn.pending),
        trade: json<TradeOffer>(w.turn.trade),
      }
    : null;
  return {
    phase: w.phase,
    round: w.round,
    order: [...(w.order ?? [])],
    players,
    board,
    turn,
    queen: { hp: w.queen.hp, pos: orNull(w.queen.pos) },
    spore: w.spore,
    result: json<GameResult>(w.result),
    log: (w.log ?? []).map((e) => JSON.parse(e) as GameEvent),
    deckLeft: w.deckLeft,
    piles: json<Record<PileId, PileView>>(w.piles) ?? pileViews({ chodby: [], saly: [], jeskyne: [] }),
    monstersLeft: w.monstersLeft,
    treasuresLeft: w.treasuresLeft,
  };
}
