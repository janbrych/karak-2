import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { boot, type ColyseusTestServer } from "@colyseus/testing";
import { GAME_NAME, MAX_PLAYERS, PROTOCOL_VERSION, ROOM_NAME } from "@game/shared";
import { createGameServer } from "./app.ts";
import { cleanName } from "./rooms/GameRoom.ts";

let colyseus: ColyseusTestServer;

beforeAll(async () => { colyseus = await boot(createGameServer(), 2599); });
afterAll(async () => { await colyseus.shutdown(); });
beforeEach(async () => { await colyseus.cleanup(); });

/** Počkat, až dorazí změny stavu ze serveru. */
const tick = () => new Promise((r) => setTimeout(r, 100));

const join = (name: string, protocol = PROTOCOL_VERSION) => colyseus.sdk.joinOrCreate(ROOM_NAME, { name, protocol });

describe("server", () => {
  it("GET /health odpoví, že server žije", async () => {
    const res = await colyseus.http.get("/health");
    expect(res.data).toMatchObject({ ok: true, game: GAME_NAME, protocol: PROTOCOL_VERSION });
  });

  it("hráč se připojí přezdívkou a vidí sám sebe ve stavu", async () => {
    const room = await join("  Jan  ");
    await tick();
    expect(room.state.phase).toBe("lobby");
    expect(room.state.players.get(room.sessionId)?.name).toBe("Jan");
    await room.leave();
  });

  it("druhý hráč přijde do stejné místnosti a oba se vidí", async () => {
    const a = await join("Ana");
    const b = await join("Bob");
    expect(b.roomId).toBe(a.roomId);
    await tick();
    expect(a.state.players.size).toBe(2);
    await b.leave();
    await tick();
    expect(a.state.players.size).toBe(1);
    await a.leave();
  });

  it(`místnost má max. ${MAX_PLAYERS} hráčů, další dostane novou`, async () => {
    const rooms = [];
    for (let i = 0; i < MAX_PLAYERS; i++) rooms.push(await join(`H${i}`));
    const extra = await join("Navíc");
    expect(extra.roomId).not.toBe(rooms[0].roomId);
    for (const r of [...rooms, extra]) await r.leave();
  });

  it("klient se starou verzí protokolu se nepřipojí", async () => {
    await expect(join("Starý", PROTOCOL_VERSION - 1)).rejects.toThrow();
  });
});

describe("přezdívka", () => {
  it("ořízne mezery, řídicí znaky a délku; prázdná → náhradní jméno", () => {
    expect(cleanName("  Jan ", "X")).toBe("Jan");
    expect(cleanName("a\u0000b\nc", "X")).toBe("abc");
    expect(cleanName("x".repeat(50), "X")).toHaveLength(20);
    expect(cleanName("   ", "Hráč 1")).toBe("Hráč 1");
    expect(cleanName(42, "Hráč 1")).toBe("Hráč 1");
  });
});
