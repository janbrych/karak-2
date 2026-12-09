/**
 * Start hry, střídání tahů a konec kola (krok 2.10, pravidla 3, 4, 5).
 */
import { RULES } from "../config.ts";
import { HERO_IDS, type HeroId } from "../content/heroes.ts";
import { type Edge, type HexKey, hexKey, neighbor, parseKey } from "../hex.ts";
import { createRng, d6, int } from "../rng.ts";
import type { GameEvent, GameState, PlayerId } from "../types.ts";
import { poisonAtTurnEnd } from "./abilities.ts";
import { adjacentConnected, buildDeck, buildMonsterBag, buildTreasureBag, infectedCount, initialBoard, isConnected } from "./board.ts";
import { beginTurn, createPlayer, fail, ok, pushLog, type ActionResult } from "./common.ts";
import { applyTurnStart } from "./rest.ts";
import { campHealAtTurnEnd } from "./camp.ts";
import { addSpore, infect } from "./spores.ts";

export type LobbyPlayer = { id: PlayerId; name: string; hero: HeroId };

/**
 * Nová rozehraná hra. Hráči v pořadí sedadel, začínající hráč se vylosuje,
 * hraje se dál v pořadí sedadel. Vrací stav i úvodní události.
 */
export function startGame(
  players: LobbyPlayer[],
  seed: number,
  opts: { secure?: boolean } = {},
): { state: GameState; events: GameEvent[] } {
  if (players.length < RULES.minPlayers || players.length > RULES.maxPlayers) {
    throw new Error(`Hrát mohou ${RULES.minPlayers}–${RULES.maxPlayers} hráči.`);
  }
  const heroes = players.map((p) => p.hero);
  if (new Set(heroes).size !== heroes.length) throw new Error("Každý hrdina může být ve hře jen jednou.");
  if (heroes.some((h) => !HERO_IDS.includes(h))) throw new Error("Neznámý hrdina.");
  if (new Set(players.map((p) => p.id)).size !== players.length) throw new Error("Duplicitní hráč.");

  // server hraje s bezpečnou náhodou, testy se seedem (opakovatelné)
  const rng = createRng(seed, opts.secure);
  const state: GameState = {
    phase: "playing",
    round: 1,
    order: [],
    players: {},
    board: initialBoard(),
    turn: null,
    queen: { hp: RULES.queen.hp, pos: null },
    spore: 0,
    deck: buildDeck(rng, players.length),
    monsterBag: buildMonsterBag(rng),
    treasureBag: buildTreasureBag(rng),
    lootBag: [],
    rng,
    result: null,
    log: [],
  };
  // začínající hráč náhodně, pak po směru (pořadí sedadel)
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

/** Kdo je teď na tahu. */
export function currentPlayer(state: GameState): PlayerId | null {
  return state.turn?.player ?? null;
}

/**
 * Akce: ukončit tah.
 * Konec tahu na zamořené dlaždici = jed (Borek ne). Pak další hráč; po posledním konec kola.
 */
export function endTurn(state: GameState, playerId: PlayerId): ActionResult {
  if (state.phase !== "playing") return fail("Hra neběží.");
  const turn = state.turn;
  if (!turn || turn.player !== playerId) return fail("Teď nejsi na tahu.");
  if (turn.pending) return fail("Nejdřív dokonči rozhodnutí (natočení dlaždice / souboj).");
  const events: GameEvent[] = [];
  finishTurn(state, playerId, events);
  pushLog(state, events);
  return ok(events);
}

function finishTurn(state: GameState, playerId: PlayerId, events: GameEvent[]): void {
  poisonAtTurnEnd(state, state.players[playerId], events);
  if (state.result) return;
  campHealAtTurnEnd(state, state.players[playerId], events);
  advance(state, playerId, events);
}

/** Předá tah dalšímu hráči (přeskočí omráčené), po posledním hráči proběhne konec kola. */
function advance(state: GameState, fromPlayer: PlayerId, events: GameEvent[]): void {
  let idx = state.order.indexOf(fromPlayer);
  // max. 2 kola dokola – každé vynechání omráčení spotřebuje, takže se smyčka vždy zastaví
  for (let guard = 0; guard < state.order.length * 2 + 2; guard++) {
    idx++;
    if (idx >= state.order.length) {
      idx = 0;
      endRound(state, events);
      if (state.result) return;
      state.round++;
    }
    if (startTurnOf(state, state.order[idx], events)) return;
    if (state.result) return;
  }
}

/** Začne tah hráče. Vrací false, když hráč tah vynechává (omráčení / pád na jed). */
function startTurnOf(state: GameState, playerId: PlayerId, events: GameEvent[]): boolean {
  beginTurn(state, playerId);
  events.push({ type: "turnStart", player: playerId, round: state.round });
  const start = applyTurnStart(state, playerId);
  events.push(...start.events);
  if (start.skip) {
    state.turn = null;
    return false;
  }
  return true;
}

/**
 * Konec kola – houba roste (pravidla 5):
 *  1. Sporová matka zamoří sousední propojené dlaždice.
 *  2. Kostka spor (k6) = směr; každá zamořená dlaždice zamoří propojeného souseda v tom směru.
 *  3. Padne-li 6 → Sporoměr +1.
 *  4. Za každých 5 zamořených dlaždic Sporoměr +1.
 */
export function endRound(state: GameState, events: GameEvent[]): void {
  for (const key of Object.keys(state.board) as HexKey[]) {
    if (state.board[key].monster === "matka") {
      for (const n of adjacentConnected(state.board, key)) infect(state, n, events);
    }
  }
  const die = d6(state.rng);
  const dir = (die - 1) as Edge;
  const spread: HexKey[] = [];
  for (const key of Object.keys(state.board) as HexKey[]) {
    if (state.board[key].infected && isConnected(state.board, key, dir)) {
      spread.push(hexKey(neighbor(parseKey(key), dir)));
    }
  }
  for (const k of spread) infect(state, k, events);
  let add = 0;
  if (die >= RULES.sporeBurstMin) add++;
  add += Math.floor(infectedCount(state.board) / RULES.sporePerInfected);
  addSpore(state, add, events);
  events.push({ type: "sporeRoll", die, spore: state.spore });
}

