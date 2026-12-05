/**
 * Společné pomůcky pro herní akce: výsledek akce, hráči, tah.
 */
import { RULES } from "../config.ts";
import { HEROES, type HeroId } from "../content/heroes.ts";
import type { HexKey } from "../hex.ts";
import { emptyFame, type CombatPending, type GameEvent, type GameState, type PlayerId, type PlayerState } from "../types.ts";
import { START_KEY } from "./board.ts";

/** Výsledek akce – server ho pošle klientovi, chybu ukáže jako hlášku. */
export type ActionResult = { ok: true; events: GameEvent[] } | { ok: false; error: string };

export const ok = (events: GameEvent[] = []): ActionResult => ({ ok: true, events });
export const fail = (error: string): ActionResult => ({ ok: false, error });

/** Maximální délka logu ve stavu. */
const LOG_LIMIT = 60;

/** Přidá události do logu stavu (oříznutého na posledních LOG_LIMIT). */
export function pushLog(state: GameState, events: GameEvent[]): void {
  state.log.push(...events);
  if (state.log.length > LOG_LIMIT) state.log.splice(0, state.log.length - LOG_LIMIT);
}

export function createPlayer(id: PlayerId, name: string, seat: number, hero: HeroId | null = null): PlayerState {
  const def = hero ? HEROES[hero] : null;
  return {
    id, name, seat, connected: true, hero, ready: false,
    pos: START_KEY,
    hp: def?.hp ?? 0,
    maxHp: def?.hp ?? 0,
    poison: 0, curse: null, stunned: false,
    weapons: [], spells: def ? (def.startSpells as PlayerState["spells"]).slice() : [],
    hasKey: false, relics: [], trophies: [],
    fame: emptyFame(),
    stats: { kills: 0, explored: 0, falls: 0, burned: 0 },
  };
}

/** Akční body na tah podle počtu hráčů. */
export function abPerTurn(state: GameState): number {
  return state.order.length === 2 ? RULES.abTwoPlayers : RULES.ab;
}

/** Nastaví nový tah pro hráče (bez efektů začátku tahu – ty řeší krok 2.9/2.10). */
export function beginTurn(state: GameState, player: PlayerId): void {
  state.turn = {
    player, ab: abPerTurn(state), explored: false, burnFameGiven: false,
    lockpickUsed: false, cameFrom: null, pending: null, over: false, trade: null,
  };
}

/**
 * Společná kontrola před akcí hráče: hra běží, je jeho tah, nic nečeká na rozhodnutí.
 * Vrací chybovou hlášku, nebo null když je vše v pořádku.
 */
export function checkActor(state: GameState, player: PlayerId): string | null {
  if (state.phase !== "playing") return "Hra neběží.";
  if (!state.turn || state.turn.player !== player) return "Teď nejsi na tahu.";
  if (state.turn.pending) return "Nejdřív dokonči rozhodnutí (natočení dlaždice / souboj).";
  if (state.turn.over) return "Tvůj tah už skončil.";
  if (!state.players[player]) return "Neznámý hráč.";
  return null;
}

export function heroOf(p: PlayerState): HeroId | null {
  return p.hero;
}

export function tileAt(state: GameState, key: HexKey) {
  return state.board[key];
}

/** Čekání na souboj po vstupu na dlaždici s příšerou. */
export function combatPending(target: HexKey, ranged = false): CombatPending {
  return { kind: "combat", target, ranged, stage: "before", dice: null, jiskra: false };
}
