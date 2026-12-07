/**
 * Spuštění testovacího serveru na zvoleném portu.
 * (`boot()` z @colyseus/testing u předaného Serveru port ignoruje a vždy použije 2568 –
 * dva testovací soubory běžící souběžně by se pak praly o port.)
 */
import { ColyseusTestServer } from "@colyseus/testing";
import type { Server } from "colyseus";

export async function bootOn(server: Server, port: number): Promise<ColyseusTestServer> {
  await server.listen(port);
  return new ColyseusTestServer(server);
}
