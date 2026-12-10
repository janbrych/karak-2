/**
 * Společné pomůcky: výsledek akce, hráči, sláva, sloty akcí (pravidla 4.0, kap. 4).
 *
 * Tah = několik akcí (základ 2). Před každou akcí se hrdina smí pohnout o 1 dílek (Šedka 2).
 * Pohyb bez akce „spálí“ slot: další krok začne nový slot. Stavění, nábor a sbírání předmětů
 * smí pokračovat v rámci jedné akce (víc budov / oddílů / předmětů najednou).
 */
import { RULES } from "../config.ts";
import { HERO_HP, type HeroId } from "../content/heroes.ts";
import { emptyRes } from "../content/city.ts";
import type { HexKey } from "../hex.ts";
import { hexKey, ORIGIN } from "../hex.ts";
import type { GameEvent, GameState, PlayerId, PlayerState, SlotKind, TurnState } from "../types.ts";

export type ActionResult = { ok: true; events: GameEvent[] } | { ok: false; error: string };
export const ok = (events: GameEvent[] = []): ActionResult => ({ ok: true, events });
export const fail = (error: string): ActionResult => ({ ok: false, error });

export const START_KEY: HexKey = hexKey(ORIGIN);

const LOG_LIMIT = 60;
export function pushLog(state: GameState, events: GameEvent[]): void {
  state.log.push(...events);
  if (state.log.length > LOG_LIMIT) state.log.splice(0, state.log.length - LOG_LIMIT);
}

export function createPlayer(id: PlayerId, name: string, seat: number, hero: HeroId | null = null): PlayerState {
  return {
    id, name, seat, connected: true, hero, ready: false,
    pos: START_KEY, hp: HERO_HP, out: false,
    weapons: [], spells: hero === "zar" ? ["jiskra", "jiskra"] : [], amulet: null,
    res: emptyRes(), units: [], city: null, built: [],
    fameBase: 0, vp: 0, bigStones: 0,
    stats: { kills: 0, explored: 0, wins: 0, losses: 0, outs: 0 },
  };
}

/** Sláva = nejsilnější poražená skupina + korouhve + amulet slávy (max 10). Tolik oddílů smíš mít. */
export function fame(p: PlayerState): number {
  let f = p.fameBase;
  if (p.built.includes("korouhve")) f += RULES.fameBonus;
  if (p.amulet === "slava") f += RULES.fameBonus;
  return Math.min(RULES.fameMax, f);
}

/** Oddíly, které se počítají do limitu slávy (obr ne). */
export const armySize = (p: PlayerState): number => p.units.filter((u) => u !== "obr").length;

export function actionsPerTurn(p: PlayerState): number {
  return RULES.actions + (p.built.includes("staj") ? 1 : 0) + (p.amulet === "spech" ? 1 : 0);
}

export const moveLimit = (p: PlayerState): number => (p.hero === "sedka" ? 2 : 1);

export function beginTurn(state: GameState, player: PlayerId): void {
  state.turn = {
    player, actions: actionsPerTurn(state.players[player]), moved: 0, cont: null,
    gathered: [], portalUsed: false, cameFrom: null, pending: null, over: false,
  };
}

/** Hra běží, je jeho tah, nic nečeká. Vrací chybu nebo null. */
export function checkActor(state: GameState, player: PlayerId): string | null {
  if (state.phase !== "playing") return "Hra neběží.";
  if (!state.turn || state.turn.player !== player) return "Teď nejsi na tahu.";
  if (state.turn.pending) return "Nejdřív dokonči rozhodnutí.";
  if (state.turn.over) return "Tvůj tah už skončil.";
  if (!state.players[player]) return "Neznámý hráč.";
  return null;
}

/** Smí se hrdina pohnout? (ještě má akci, do které krok patří) */
export function canStep(turn: TurnState, p: PlayerState): boolean {
  if (turn.actions <= 0) return false;
  return turn.moved < moveLimit(p) || turn.actions > 1;
}

/** Zapíše krok (případně spálí předchozí slot). */
export function takeStep(turn: TurnState, p: PlayerState): void {
  if (turn.moved >= moveLimit(p)) { turn.actions--; turn.moved = 0; }
  turn.moved++;
  turn.cont = null;
}

/** Smí provést akci daného druhu? (pokračování stavění / náboru / sbírání je zdarma) */
export const canAct = (turn: TurnState, kind: SlotKind = null): boolean =>
  (kind !== null && turn.cont === kind) || turn.actions > 0;

/** Spotřebuje akci (pokračování stejného druhu je zdarma). */
export function spendAction(turn: TurnState, kind: SlotKind = null): void {
  if (kind !== null && turn.cont === kind) return;
  turn.actions--;
  turn.moved = 0;
  turn.cont = kind;
}

/** Hrdinové na dílku (bez `except`). */
export const heroesAt = (state: GameState, key: HexKey, except?: PlayerId): PlayerState[] =>
  Object.values(state.players).filter((p) => p.pos === key && p.id !== except);

/** Čí město stojí na dílku. */
export const cityOwnerAt = (state: GameState, key: HexKey): PlayerState | undefined =>
  Object.values(state.players).find((p) => p.city === key);
