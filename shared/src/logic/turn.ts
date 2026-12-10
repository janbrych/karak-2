/** Start hry a střídání tahů (pravidla 4.0, kap. 4). */
import { RULES } from "../config.ts";
import { HERO_HP, HERO_IDS, type HeroId } from "../content/heroes.ts";
import { UNITS, UNIT_IDS, type UnitId } from "../content/city.ts";
import { createRng, int } from "../rng.ts";
import type { GameEvent, GameState, PlayerId } from "../types.ts";
import { buildBag, buildDeck, initialBoard } from "./board.ts";
import { beginTurn, createPlayer, fail, ok, pushLog, type ActionResult } from "./common.ts";
import { endGame } from "./score.ts";

export type LobbyPlayer = { id: PlayerId; name: string; hero: HeroId };

const fullStock = () => Object.fromEntries(UNIT_IDS.map((u) => [u, UNITS[u].stock])) as Record<UnitId, number>;

/** Prázdná hra (lobby / testy). */
export function createGameState(seed: number, playerCount: number): GameState {
  if (playerCount < RULES.minPlayers || playerCount > RULES.maxPlayers) {
    throw new Error(`Počet hráčů musí být ${RULES.minPlayers}–${RULES.maxPlayers}`);
  }
  const rng = createRng(seed);
  return {
    phase: "lobby", round: 0, order: [], players: {}, board: initialBoard(), turn: null,
    queen: { pos: null, guards: RULES.queen.guards[playerCount] },
    plague: null, stock: fullStock(),
    deck: buildDeck(rng), bag: buildBag(rng), rng, result: null, log: [],
  };
}

export function startGame(players: LobbyPlayer[], seed: number, opts: { secure?: boolean } = {}): { state: GameState; events: GameEvent[] } {
  if (players.length < RULES.minPlayers || players.length > RULES.maxPlayers) {
    throw new Error(`Hrát mohou ${RULES.minPlayers}–${RULES.maxPlayers} hráči.`);
  }
  const heroes = players.map((p) => p.hero);
  if (new Set(heroes).size !== heroes.length) throw new Error("Každý hrdina může být ve hře jen jednou.");
  if (heroes.some((h) => !HERO_IDS.includes(h))) throw new Error("Neznámý hrdina.");
  if (new Set(players.map((p) => p.id)).size !== players.length) throw new Error("Duplicitní hráč.");

  const rng = createRng(seed, opts.secure);
  const state: GameState = {
    ...createGameState(seed, players.length),
    phase: "playing", round: 1, rng,
  };
  state.deck = buildDeck(rng);
  state.bag = buildBag(rng);
  const first = int(rng, 0, players.length - 1);
  const rotated = [...players.slice(first), ...players.slice(0, first)];
  rotated.forEach((lp, seat) => {
    const p = createPlayer(lp.id, lp.name, seat, lp.hero);
    p.ready = true;
    state.players[lp.id] = p;
    state.order.push(lp.id);
  });
  const events: GameEvent[] = [];
  startTurnOf(state, state.order[0], events);
  pushLog(state, events);
  return { state, events };
}

export const currentPlayer = (state: GameState): PlayerId | null => state.turn?.player ?? null;

export function endTurn(state: GameState, playerId: PlayerId): ActionResult {
  if (state.phase !== "playing") return fail("Hra neběží.");
  const turn = state.turn;
  if (!turn || turn.player !== playerId) return fail("Teď nejsi na tahu.");
  if (turn.pending) return fail("Nejdřív dokonči rozhodnutí.");
  const events: GameEvent[] = [];
  advance(state, playerId, events);
  pushLog(state, events);
  return ok(events);
}

function advance(state: GameState, from: PlayerId, events: GameEvent[]): void {
  let idx = state.order.indexOf(from);
  for (let guard = 0; guard < state.order.length * 2 + 2; guard++) {
    idx++;
    if (idx >= state.order.length) {
      idx = 0;
      state.round++;
      if (state.round > RULES.maxRounds) { endGame(state, null, events); return; }
    }
    if (startTurnOf(state, state.order[idx], events)) return;
  }
}

/** Začne tah. Hrdina v bezvědomí jen nabere životy a tah vynechá (vrací false). */
function startTurnOf(state: GameState, id: PlayerId, events: GameEvent[]): boolean {
  beginTurn(state, id);
  events.push({ type: "turnStart", player: id, round: state.round });
  const p = state.players[id];
  if (p.out) {
    p.out = false;
    p.hp = Math.min(HERO_HP, p.hp + RULES.wakeHp);
    events.push({ type: "wake", player: id });
    state.turn = null;
    return false;
  }
  return true;
}
