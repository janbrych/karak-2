import { defineServer, defineRoom, listen } from "colyseus";
import { ROOM_NAME, SERVER_PORT, GAME_NAME } from "@game/shared";
import { GameRoom } from "./rooms/GameRoom.ts";

const server = defineServer({
  rooms: {
    [ROOM_NAME]: defineRoom(GameRoom),
  },
});

// GAME_PORT (ne PORT) – PORT nastavuje dev prostředí pro Vite klienta.
const port = Number(process.env.GAME_PORT ?? SERVER_PORT);
await listen(server, port);
console.log(`${GAME_NAME} – server běží na ws://localhost:${port}`);
