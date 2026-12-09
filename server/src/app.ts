/**
 * Definice herního serveru (bez spuštění) – používá ji `index.ts` i testy.
 */
import { createEndpoint, createRouter, defineRoom, defineServer, matchMaker } from "colyseus";
import { GAME_NAME, PROTOCOL_VERSION, ROOM_NAME } from "@game/shared";
import { GameRoom } from "./rooms/GameRoom.ts";

const startedAt = Date.now();

/** GET /health – kontrola, že server žije (pro hosting a pro rychlý test v prohlížeči). */
const health = createEndpoint("/health", { method: "GET" }, async () => {
  const rooms = await matchMaker.query({ name: ROOM_NAME });
  return {
    ok: true,
    game: GAME_NAME,
    protocol: PROTOCOL_VERSION,
    rooms: rooms.length,
    players: rooms.reduce((sum, r) => sum + r.clients, 0),
    uptime: Math.round((Date.now() - startedAt) / 1000),
  };
});

/** `express` – volitelně vlastní HTTP (desktopová appka přes něj servíruje hru, viz `desktop/`). */
export function createGameServer(extra: { express?: Parameters<typeof defineServer>[0]["express"] } = {}) {
  return defineServer({
    greet: false,
    ...extra,
    rooms: {
      [ROOM_NAME]: defineRoom(GameRoom),
    },
    routes: createRouter({ health }),
  });
}
