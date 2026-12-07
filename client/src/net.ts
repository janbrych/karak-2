import { Client, type Room } from "@colyseus/sdk";
import { PROTOCOL_VERSION, ROOM_NAME, SERVER_PORT } from "@game/shared";

const SERVER_URL = import.meta.env.VITE_SERVER_URL ?? `ws://${location.hostname}:${SERVER_PORT}`;

export const client = new Client(SERVER_URL);

export function joinGame(name: string): Promise<Room> {
  return client.joinOrCreate(ROOM_NAME, { name, protocol: PROTOCOL_VERSION });
}
