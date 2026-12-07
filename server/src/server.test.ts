import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { boot, type ColyseusTestServer } from "@colyseus/testing";
import { GAME_NAME, MAX_PLAYERS, PROTOCOL_VERSION, ROOM_NAME, isRoomCode } from "@game/shared";
import { createGameServer } from "./app.ts";

let colyseus: ColyseusTestServer;

beforeAll(async () => { colyseus = await boot(createGameServer(), 2599); });
afterAll(async () => { await colyseus.shutdown(); });
beforeEach(async () => { await colyseus.cleanup(); });

/** Počkat, až dorazí změny stavu ze serveru. */
const tick = () => new Promise((r) => setTimeout(r, 100));

const create = (name: string, protocol = PROTOCOL_VERSION) => colyseus.sdk.create(ROOM_NAME, { name, protocol });
const joinCode = (code: string, name: string) => colyseus.sdk.joinById(code, { name, protocol: PROTOCOL_VERSION });
const names = (room: { state: { players: Map<string, { name: string }> } }) => [...room.state.players.values()].map((p) => p.name);

describe("server", () => {
  it("GET /health odpoví, že server žije", async () => {
    const res = await colyseus.http.get("/health");
    expect(res.data).toMatchObject({ ok: true, game: GAME_NAME, protocol: PROTOCOL_VERSION });
  });

  it("klient se starou verzí protokolu se nepřipojí", async () => {
    await expect(create("Starý", PROTOCOL_VERSION - 1)).rejects.toThrow(/verzi/);
  });
});

describe("lobby", () => {
  it("vytvoření místnosti: dostanu 4místný kód a jsem hostitel", async () => {
    const room = await create("  Jan  ");
    await tick();
    expect(isRoomCode(room.roomId)).toBe(true);
    expect(room.state.code).toBe(room.roomId);
    expect(room.state.host).toBe(room.sessionId);
    expect(room.state.phase).toBe("lobby");
    expect(names(room)).toEqual(["Jan"]);
  });

  it("kamarád se připojí kódem a oba se vidí", async () => {
    const host = await create("Ana");
    const guest = await joinCode(host.roomId, "Bob");
    await tick();
    expect(guest.roomId).toBe(host.roomId);
    expect(names(host)).toEqual(["Ana", "Bob"]);
    expect(guest.state.host).toBe(host.sessionId);
  });

  it("každá nová hra má jiný kód", async () => {
    const a = await create("A");
    const b = await create("B");
    expect(a.roomId).not.toBe(b.roomId);
  });

  it("špatný kód → chyba", async () => {
    await expect(joinCode("ZZZZ", "Bob")).rejects.toThrow();
  });

  it("stejná přezdívka dostane číslo", async () => {
    const a = await create("Jan");
    await joinCode(a.roomId, "jan");
    await tick();
    expect(names(a)).toEqual(["Jan", "jan 2"]);
  });

  it("bez přezdívky se připojit nejde", async () => {
    const a = await create("Ana");
    await expect(joinCode(a.roomId, "   ")).rejects.toThrow(/přezdívku/);
  });

  it(`max. ${MAX_PLAYERS} hráčů, další se nedostane dovnitř`, async () => {
    const host = await create("H0");
    for (let i = 1; i < MAX_PLAYERS; i++) await joinCode(host.roomId, `H${i}`);
    await expect(joinCode(host.roomId, "Navíc")).rejects.toThrow();
  });

  it("odejde hostitel → hostitelem je další hráč", async () => {
    const host = await create("Ana");
    const bob = await joinCode(host.roomId, "Bob");
    await joinCode(host.roomId, "Cyril");
    await host.leave();
    await tick();
    expect(bob.state.host).toBe(bob.sessionId);
    expect(names(bob)).toEqual(["Bob", "Cyril"]);
  });

  it("do místnosti se nedá spadnout náhodně (joinOrCreate založí vlastní)", async () => {
    const host = await create("Ana");
    const other = await colyseus.sdk.joinOrCreate(ROOM_NAME, { name: "Cizí", protocol: PROTOCOL_VERSION });
    expect(other.roomId).not.toBe(host.roomId);
  });
});
