import { listen } from "colyseus";
import { GAME_NAME, SERVER_PORT } from "@game/shared";
import { createGameServer } from "./app.ts";

// GAME_PORT (ne PORT) – PORT nastavuje dev prostředí pro Vite klienta.
const port = Number(process.env.GAME_PORT ?? SERVER_PORT);
await listen(createGameServer(), port);
console.log(`${GAME_NAME} – server běží na ws://localhost:${port}  (kontrola: http://localhost:${port}/health)`);
