/**
 * Sdílený kód mezi klientem a serverem: hex mřížka, obsah hry, pravidla a datový model.
 * Klient i server počítají ze stejných definic.
 */
export const GAME_NAME = "Sežeru haze jako jerky";
export const PROTOCOL_VERSION = 1;

/** Jméno Colyseus místnosti, do které se hráči připojují. */
export const ROOM_NAME = "game";

/** Výchozí port serveru (lokálně). */
export const SERVER_PORT = 2567;

export { RULES } from "./config.ts";
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 5;

export * from "./lobby.ts";
export * from "./view.ts";
export * from "./protocol.ts";
export * from "./hex.ts";
export * from "./rng.ts";
export * from "./types.ts";
export * from "./content/heroes.ts";
export * from "./content/monsters.ts";
export * from "./content/items.ts";
export * from "./content/tiles.ts";
export * from "./content/camp.ts";
export * from "./content/loot.ts";
export * from "./logic/board.ts";
export * from "./logic/state.ts";
export * from "./logic/common.ts";
export * from "./logic/movement.ts";
export * from "./logic/explore.ts";
export * from "./logic/spores.ts";
export * from "./logic/health.ts";
export * from "./logic/items.ts";
export * from "./logic/endgame.ts";
export * from "./logic/combat.ts";
export * from "./logic/inventory.ts";
export * from "./logic/abilities.ts";
export * from "./logic/camp.ts";
export * from "./logic/loot.ts";
export * from "./logic/rest.ts";
export * from "./logic/turns.ts";
export * from "./logic/actions.ts";
export * from "./logic/bot.ts";
