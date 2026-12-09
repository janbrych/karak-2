import { Client, type Room } from "@colyseus/sdk";
import { PROTOCOL_VERSION, ROOM_NAME, SERVER_PORT, fromWire, type Action, type HeroId, type PublicGame, type WireGame, type Emote } from "@game/shared";

/**
 * Adresa herního serveru:
 *  - `?server=wss://…` v adrese (desktopová appka tak přepíná na online server),
 *  - `VITE_SERVER_URL` při sestavení (GitHub Pages → Fly.io),
 *  - `VITE_SAME_HOST` (desktopová appka): server je tam, odkud se hra načetla – i pro kamarády v síti,
 *  - jinak port 2567 na stejném počítači (vývoj).
 */
const SERVER_URL = new URLSearchParams(location.search).get("server")
  || import.meta.env.VITE_SERVER_URL
  || (import.meta.env.VITE_SAME_HOST
    ? `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}`
    : `ws://${location.hostname}:${SERVER_PORT}`);

export const client = new Client(SERVER_URL);

/** Založit novou hru – kdo ji založí, je hostitel. */
export function createGame(name: string): Promise<Room> {
  return client.create(ROOM_NAME, { name, protocol: PROTOCOL_VERSION });
}

/** Hrát sám proti počítači: místnost rovnou s `bots` počítačovými hráči, nikdo další se nepřipojí. */
export function createSolo(name: string, bots: number): Promise<Room> {
  return client.create(ROOM_NAME, { name, protocol: PROTOCOL_VERSION, solo: bots });
}

/** Připojit se ke hře kamaráda kódem místnosti. */
export function joinByCode(code: string, name: string): Promise<Room> {
  return client.joinById(code, { name, protocol: PROTOCOL_VERSION });
}

/** Návrat do místnosti po výpadku / obnovení stránky. */
export function reconnect(token: string): Promise<Room> {
  return client.reconnect(token);
}

/*
 * „Vstupenka“ pro návrat: token od serveru uložený v sessionStorage (platí pro tuto záložku,
 * přežije obnovení stránky). Server drží místo v rozehrané hře 10 minut.
 */
const TICKET_KEY = "sezeru.ticket";
export type Ticket = { code: string; token: string };

export function saveTicket(room: Room) {
  sessionStorage.setItem(TICKET_KEY, JSON.stringify({ code: room.roomId, token: room.reconnectionToken }));
}
export function loadTicket(): Ticket | null {
  try { return JSON.parse(sessionStorage.getItem(TICKET_KEY) ?? "null") as Ticket | null; } catch { return null; }
}
export function clearTicket() {
  sessionStorage.removeItem(TICKET_KEY);
}

/** Chyba ze serveru → česká věta pro hráče. */
export function errorText(e: unknown, code?: string): string {
  const msg = String((e as Error)?.message ?? e ?? "");
  if (/not found/i.test(msg)) return `Hra s kódem ${code ?? ""} neexistuje. Zkontroluj kód.`;
  if (/locked/i.test(msg)) return "Do této hry už se nedá připojit (je plná nebo už začala).";
  if (/ECONNREFUSED|Failed to fetch|NetworkError|network|offline|connect/i.test(msg)) return "Server je nedostupný. Zkus to za chvíli.";
  return msg || "Neznámá chyba.";
}

/** Prostý (ne-Schema) obraz lobby pro React. */
export type LobbyView = {
  code: string;
  host: string;
  phase: string;
  turn: string;
  me: string;
  /** Hra sám proti počítači. */
  solo: boolean;
  players: { id: string; name: string; hero: string; connected: boolean; bot: boolean }[];
  /** Odpočet autopilota za odpojeného hráče (vylepšení 9); `for` prázdné = žádný. */
  autopilot: { for: string; ms: number; seq: number };
};

export function lobbyView(room: Room): LobbyView {
  const s = room.state as {
    code: string; host: string; phase: string; solo?: boolean; game?: { turn?: { player: string } };
    autopilotFor?: string; autopilotMs?: number; autopilotSeq?: number;
    players: { forEach(cb: (p: { name: string; hero: string; connected: boolean; bot?: boolean }, id: string) => void): void };
  };
  const players: LobbyView["players"] = [];
  s.players?.forEach((p, id) => players.push({ id, name: p.name, hero: p.hero ?? "", connected: p.connected, bot: !!p.bot }));
  return {
    code: s.code ?? room.roomId, host: s.host ?? "", phase: s.phase ?? "lobby", turn: s.game?.turn?.player ?? "",
    me: room.sessionId, players, solo: !!s.solo,
    autopilot: { for: s.autopilotFor ?? "", ms: s.autopilotMs ?? 0, seq: s.autopilotSeq ?? 0 },
  };
}

/** Zprávy pro server v lobby. */
export const send = {
  pickHero: (room: Room, hero: HeroId | "") => room.send("pickHero", { hero }),
  start: (room: Room) => room.send("start"),
  action: (room: Room, action: Action) => room.send("action", action),
  emote: (room: Room, emoji: Emote) => room.send("emote", { emoji }),
  addBot: (room: Room) => room.send("addBot"),
  removeBot: (room: Room, id: string) => room.send("removeBot", { id }),
};

/** Veřejný stav rozehrané hry ze Schema (null v lobby). */
export function gameView(room: Room): PublicGame | null {
  const g = (room.state as { game?: { toJSON(): unknown } }).game;
  return g ? fromWire(g.toJSON() as WireGame) : null;
}
