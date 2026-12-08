/**
 * Průzkum z kupek (pravidla 4.2 a 10.2, verze 2 – volné pokládání).
 *
 * Průběh:
 *  1. `drawPile(pile)` – hráč si vybere jednu ze tří kupek (vrchní karta je vidět), zaplatí AB (jako krok) a táhne.
 *     Kamenec táhne z kupky 2 → čeká se na `chooseTile` (Srdce chrámu se vybere samo).
 *  2. `placeTile(at, rotation)` – dlaždici položí na libovolné prázdné místo u desky a natočí ji jakkoli;
 *     aspoň jeden průchod musí navazovat na sousední dlaždici. Ostatní hrany bez protějšku jsou zeď.
 *  3. Symbol se vyhodnotí hned (příšera, truhla, klíč, zamoření, královna). Hrdina na dlaždici
 *     sám nevstupuje a v tahu se může dál hýbat. Prozkoumat jde jednou za tah.
 *
 * Prorazit zeď (2 AB): když vrchní kartu žádné kupky nejde položit nikam a Srdce ještě nebylo objeveno –
 * dlaždice pak jde jen vedle hrdiny a otevře mu průchod.
 */
import { RULES } from "../config.ts";
import { edgeBetween, hexKey, neighbor, parseKey, rotateMask, type Edge, type HexKey } from "../hex.ts";
import { PILE_IDS, type PileId, type TileCard } from "../content/tiles.ts";
import type { GameState, PlaceInfo, PlayerId } from "../types.ts";
import { breakWallOptions, connections, drawTile, placeTileAt, placementOptions, returnTileToBottom } from "./board.ts";
import { checkActor, fail, ok, pushLog, type ActionResult } from "./common.ts";
import { walkCost } from "./movement.ts";

export type PlaceOptions = { at: HexKey; rotations: number[] }[];

/** Kam jde kartu položit v daném režimu. */
export function cardOptions(state: Pick<GameState, "board">, card: TileCard, info: Pick<PlaceInfo, "breakWall" | "from">): PlaceOptions {
  return info.breakWall ? breakWallOptions(state.board, info.from, card) : placementOptions(state.board, card);
}

/** Jde z kupky táhnout tak, aby se karta dala položit? (Kamenec může vzít i druhou kartu.) */
function pileUsable(state: GameState, pile: PileId, hero: string | null, breakWall: boolean, from: HexKey): boolean {
  const cards = state.piles[pile].slice(0, hero === "kamenec" ? 2 : 1);
  return cards.some((c) => cardOptions(state, c, { breakWall, from }).length > 0);
}

/** Z kterých kupek teď hráč může táhnout (a jestli jde o Prorazit zeď). */
export function legalPiles(state: GameState, playerId: PlayerId): { piles: PileId[]; breakWall: boolean } {
  const none = { piles: [] as PileId[], breakWall: false };
  if (checkActor(state, playerId)) return none;
  const turn = state.turn!;
  const p = state.players[playerId];
  if (turn.explored || p.curse === "mist") return none;
  const normal = PILE_IDS.filter((k) => pileUsable(state, k, p.hero, false, p.pos));
  if (normal.length) return turn.ab >= walkCost(p) ? { piles: normal, breakWall: false } : none;
  if (state.queen.pos !== null || turn.ab < RULES.cost.breakWall) return none;
  const wall = PILE_IDS.filter((k) => pileUsable(state, k, p.hero, true, p.pos));
  return wall.length ? { piles: wall, breakWall: true } : none;
}

/** Akce: táhnout z kupky. */
export function drawPile(state: GameState, playerId: PlayerId, pile: PileId): ActionResult {
  const err = checkActor(state, playerId);
  if (err) return fail(err);
  const turn = state.turn!;
  const p = state.players[playerId];
  if (turn.explored) return fail("V tomto tahu už jsi prozkoumával.");
  if (p.curse === "mist") return fail("Kletba Mlha v hlavě – nemůžeš prozkoumávat.");
  if (!PILE_IDS.includes(pile)) return fail("Neznámá kupka.");
  if (state.piles[pile].length === 0) return fail("Kupka je prázdná.");
  const legal = legalPiles(state, playerId);
  const cost = legal.breakWall ? RULES.cost.breakWall : walkCost(p);
  if (!legal.piles.includes(pile)) {
    if (turn.ab < cost) return fail("Nemáš dost akčních bodů.");
    return fail("Dlaždici z téhle kupky teď nejde nikam položit.");
  }
  turn.ab -= cost;
  const info: PlaceInfo = { pile, from: p.pos, breakWall: legal.breakWall };

  const first = drawTile(state, pile)!;
  if (p.hero === "kamenec" && state.piles[pile].length > 0) {
    const second = drawTile(state, pile)!;
    const usable = (c: TileCard) => cardOptions(state, c, info).length > 0;
    // Srdce chrámu vrátit nesmí → vybere se samo; nepoložitelná karta se nenabízí
    const forced = first.def === "srdce" ? first : second.def === "srdce" ? second
      : !usable(second) ? first : !usable(first) ? second : null;
    if (forced) {
      returnTileToBottom(state, forced === first ? second : first);
      turn.pending = { kind: "placeTile", card: forced, ...info };
      return ok();
    }
    turn.pending = { kind: "chooseTile", cards: [first, second], ...info };
    return ok();
  }
  turn.pending = { kind: "placeTile", card: first, ...info };
  return ok();
}

/** Akce (Kamenec): vybrat jednu ze dvou tažených dlaždic, druhá jde pod kupku. */
export function chooseTile(state: GameState, playerId: PlayerId, index: 0 | 1): ActionResult {
  const turn = state.turn;
  if (!turn || turn.player !== playerId || turn.pending?.kind !== "chooseTile") return fail("Teď nevybíráš dlaždici.");
  if (index !== 0 && index !== 1) return fail("Neplatná volba.");
  const { cards, kind: _k, ...info } = turn.pending;
  returnTileToBottom(state, cards[1 - index]);
  turn.pending = { kind: "placeTile", card: cards[index], ...info };
  return ok();
}

/** Akce: položit taženou dlaždici na místo `at` v natočení `rotation` (0–5). */
export function placeTile(state: GameState, playerId: PlayerId, at: HexKey, rotation: number): ActionResult {
  const turn = state.turn;
  if (!turn || turn.player !== playerId || turn.pending?.kind !== "placeTile") return fail("Teď nepokládáš dlaždici.");
  const pend = turn.pending;
  if (!Number.isInteger(rotation) || rotation < 0 || rotation > 5) return fail("Neplatné natočení.");
  const spot = cardOptions(state, pend.card, pend).find((o) => o.at === at);
  if (!spot) return fail("Sem dlaždici položit nejde.");
  const shape = rotateMask(pend.card.pattern, rotation);
  // souměrná dlaždice: jiné natočení se stejným tvarem je taky v pořádku
  if (!spot.rotations.some((r) => rotateMask(pend.card.pattern, r) === shape)) {
    return fail("Takhle dlaždice nenavazuje na žádný průchod.");
  }
  if (pend.breakWall) {
    const e = edgeBetween(parseKey(pend.from), parseKey(at));
    if (e !== null) state.board[pend.from].openings |= 1 << e;
  }
  turn.pending = null;
  const { events } = placeTileAt(state, at, pend.card, rotation, { player: playerId });
  state.players[playerId].stats.explored++;
  turn.explored = true;
  pushLog(state, events);
  return ok(events);
}

/** Navazuje karta na `at` v natočení `rotation` aspoň jedním průchodem? */
export function connectsAt(state: Pick<GameState, "board">, card: TileCard, at: HexKey, rotation: number): boolean {
  return connections(state.board, at, rotateMask(card.pattern, rotation)) > 0;
}

/** Sousední místo přes hranu. */
export function exploreTarget(from: HexKey, edge: Edge): HexKey {
  return hexKey(neighbor(parseKey(from), edge));
}
