/**
 * Průzkum (pravidla 4.2 a 10.2, verze 3 – jeden balíček rubem nahoru).
 *
 * Průběh:
 *  1. `explore(edge)` – hrdina vyrazí volným průchodem své dlaždice do neznáma (1 AB jako krok).
 *     Táhne se vrchní karta balíčku – nikdo neví, co přijde. Kamenec táhne 2 → `chooseTile`
 *     (Srdce chrámu se vybere samo).
 *  2. `rotateTile(rotation)` – hráč dlaždici natočí; musí mít průchod zpátky k hrdinovi.
 *     Když jde natočit jen jedním způsobem, položí se sama.
 *  3. Hrdina na novou dlaždici hned vstoupí. Na každé nové dlaždici (kromě Svatyně a Srdce)
 *     se objeví příšera → okamžitý souboj. Výhra = hrdina zůstává, prohra / remíza = ústup.
 *     Souboj končí tah; bez příšery (Svatyně) může hrdina pokračovat dál.
 *
 * Prorazit zeď (2 AB): jen když na stole není žádný volný průchod a Srdce ještě nebylo objeveno.
 */
import { RULES } from "../config.ts";
import { type Edge, type HexKey, hexKey, neighbor, parseKey, rotateMask } from "../hex.ts";
import type { TileCard } from "../content/tiles.ts";
import type { ExploreInfo, GameEvent, GameState, PlayerId } from "../types.ts";
import {
  allowedRotations, anyFrontier, drawTile, frontierEdges, placeTileFrom, returnTileToBottom, wallEdges,
} from "./board.ts";
import { checkActor, combatPending, fail, ok, pushLog, type ActionResult } from "./common.ts";
import { walkCost } from "./movement.ts";

/** Může se teď prorazit zeď? (žádný volný průchod na celém stole, Srdce ještě není) */
export function canBreakWall(state: GameState): boolean {
  return state.queen.pos === null && !anyFrontier(state.board) && state.deck.length > 0;
}

/** Hrany, přes které hráč teď může prozkoumávat (prázdné, když nemůže). */
export function legalExploreEdges(state: GameState, playerId: PlayerId): { edges: Edge[]; breakWall: boolean } {
  const none = { edges: [] as Edge[], breakWall: false };
  if (checkActor(state, playerId)) return none;
  const turn = state.turn!;
  const p = state.players[playerId];
  if (p.curse === "mist" || state.deck.length === 0) return none;
  if (state.board[p.pos]?.monster) return none;
  const edges = frontierEdges(state.board, p.pos);
  if (edges.length) return turn.ab >= walkCost(p) ? { edges, breakWall: false } : none;
  if (canBreakWall(state) && turn.ab >= RULES.cost.breakWall) return { edges: wallEdges(state.board, p.pos), breakWall: true };
  return none;
}

/** Akce: vyrazit do neznáma přes hranu `edge` své dlaždice. */
export function explore(state: GameState, playerId: PlayerId, edge: Edge): ActionResult {
  const err = checkActor(state, playerId);
  if (err) return fail(err);
  const turn = state.turn!;
  const p = state.players[playerId];
  if (p.curse === "mist") return fail("Kletba Mlha v hlavě – nemůžeš prozkoumávat.");
  if (state.deck.length === 0) return fail("Balíček dlaždic je prázdný.");

  const legal = legalExploreEdges(state, playerId);
  const cost = legal.breakWall ? RULES.cost.breakWall : walkCost(p);
  if (!legal.edges.includes(edge)) {
    if (turn.ab < cost) return fail("Nemáš dost akčních bodů.");
    return fail("Tímhle směrem prozkoumávat nejde.");
  }

  turn.ab -= cost;
  const info: ExploreInfo = { from: p.pos, edge, pos: hexKey(neighbor(parseKey(p.pos), edge)), breakWall: legal.breakWall };

  const first = drawTile(state)!;
  if (p.hero === "kamenec" && state.deck.length > 0) {
    const second = drawTile(state)!;
    // Srdce chrámu vrátit nesmí → vybere se samo
    if (first.def === "srdce" || second.def === "srdce") {
      const [heart, other] = first.def === "srdce" ? [first, second] : [second, first];
      returnTileToBottom(state, other);
      return askRotation(state, playerId, heart, info);
    }
    turn.pending = { kind: "chooseTile", cards: [first, second], ...info };
    return ok();
  }
  return askRotation(state, playerId, first, info);
}

/** Akce (Kamenec): vybrat jednu ze dvou tažených dlaždic, druhá jde pod balíček. */
export function chooseTile(state: GameState, playerId: PlayerId, index: 0 | 1): ActionResult {
  const turn = state.turn;
  if (!turn || turn.player !== playerId || turn.pending?.kind !== "chooseTile") return fail("Teď nevybíráš dlaždici.");
  if (index !== 0 && index !== 1) return fail("Neplatná volba.");
  const { cards, kind: _k, ...info } = turn.pending;
  turn.pending = null;
  returnTileToBottom(state, cards[1 - index]);
  return askRotation(state, playerId, cards[index], info);
}

/** Akce: natočit a položit taženou dlaždici. */
export function rotateTile(state: GameState, playerId: PlayerId, rotation: number): ActionResult {
  const turn = state.turn;
  if (!turn || turn.player !== playerId || turn.pending?.kind !== "rotateTile") return fail("Teď nepokládáš dlaždici.");
  const pending = turn.pending;
  if (!Number.isInteger(rotation) || rotation < 0 || rotation > 5) return fail("Neplatné natočení.");
  // souměrná dlaždice: jiné natočení se stejným tvarem je taky v pořádku
  const shape = rotateMask(pending.card.pattern, rotation);
  const ok2 = pending.allowedRotations.find((r) => rotateMask(pending.card.pattern, r) === shape);
  if (ok2 === undefined) return fail("Takhle dlaždice nenavazuje na průchod.");
  turn.pending = null;
  return finishExplore(state, playerId, pending.card, ok2, pending);
}

/** Natočení, která navazují na průchod (bez souměrných duplicit). */
export function exploreRotations(card: TileCard, edge: Edge): number[] {
  const seen = new Set<number>();
  return allowedRotations(card, edge).filter((r) => {
    const shape = rotateMask(card.pattern, r);
    if (seen.has(shape)) return false;
    seen.add(shape);
    return true;
  });
}

function askRotation(state: GameState, playerId: PlayerId, card: TileCard, info: ExploreInfo): ActionResult {
  const rotations = exploreRotations(card, info.edge);
  if (rotations.length === 1) return finishExplore(state, playerId, card, rotations[0], info);
  state.turn!.pending = { kind: "rotateTile", card, allowedRotations: rotations, ...info };
  return ok();
}

function finishExplore(state: GameState, playerId: PlayerId, card: TileCard, rotation: number, info: ExploreInfo): ActionResult {
  const turn = state.turn!;
  const p = state.players[playerId];
  const { tile, events } = placeTileFrom(state, info.from, info.edge, card, rotation, {
    breakWall: info.breakWall, player: playerId,
  });
  const all: GameEvent[] = [...events, { type: "move", player: playerId, from: info.from, to: info.pos }];
  p.pos = info.pos;
  p.stats.explored++;
  turn.explored = true;
  turn.cameFrom = info.from;
  if (tile.monster) turn.pending = combatPending(info.pos);
  pushLog(state, all);
  return ok(all);
}

/** Pro UI: kam vede hrana (klíč nového místa). */
export function exploreTarget(from: HexKey, edge: Edge): HexKey {
  return hexKey(neighbor(parseKey(from), edge));
}
