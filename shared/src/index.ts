/**
 * Sdílený kód mezi klientem a serverem.
 * Zatím jen konstanty – datový model (krok 2.2) a pravidla (2.3–2.10) přibudou sem,
 * aby klient i server počítali úplně stejně.
 */
export const GAME_NAME = "Sežeru háže jako jerky";
export const PROTOCOL_VERSION = 1;

/** Jméno Colyseus místnosti, do které se hráči připojují. */
export const ROOM_NAME = "game";

/** Výchozí port serveru (lokálně). */
export const SERVER_PORT = 2567;

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 5;
