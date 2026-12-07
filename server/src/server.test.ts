import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { boot, type ColyseusTestServer } from "@colyseus/testing";
import {
  GAME_NAME, MAX_PLAYERS, PROTOCOL_VERSION, ROOM_NAME, fromWire, isRoomCode, publicView, type GameState, type WireGame,
} from "@game/shared";
import { createGameServer } from "./app.ts";

let colyseus: ColyseusTestServer;

beforeAll(async () => { colyseus = await boot(createGameServer(), 2599); });
afterAll(async () => { await colyseus.shutdown(); });
beforeEach(async () => { await colyseus.cleanup(); });

/** Počkat, až dorazí změny stavu ze serveru. */
const tick = () => new Promise((r) => setTimeout(r, 100));

const create = (name: string, protocol = PROTOCOL_VERSION) => colyseus.sdk.create(ROOM_NAME, { name, protocol });
const joinCode = (code: string, name: string) => colyseus.sdk.joinById(code, { name, protocol: PROTOCOL_VERSION });
/** Další chybová zpráva, kterou server pošle tomuto klientovi. */
const nextError = (room: { onMessage: (t: string, cb: (m: { message: string }) => void) => unknown }) =>
  new Promise<string>((resolve) => room.onMessage("error", (m) => resolve(m.message)));
const heroOf = (room: { state: { players: Map<string, { hero: string }> } }, id: string) => room.state.players.get(id)?.hero;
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

describe("výběr hrdinů a start", () => {
  async function two() {
    const host = await create("Ana");
    const guest = await joinCode(host.roomId, "Bob");
    await tick();
    return { host, guest };
  }

  it("hráč si vybere hrdinu, ostatní to vidí; výběr jde zrušit", async () => {
    const { host, guest } = await two();
    guest.send("pickHero", { hero: "vesna" });
    await tick();
    expect(heroOf(host, guest.sessionId)).toBe("vesna");
    guest.send("pickHero", { hero: "" });
    await tick();
    expect(heroOf(host, guest.sessionId)).toBe("");
  });

  it("stejného hrdinu nemůžou mít dva", async () => {
    const { host, guest } = await two();
    host.send("pickHero", { hero: "borek" });
    await tick();
    const err = nextError(guest);
    guest.send("pickHero", { hero: "borek" });
    expect(await err).toMatch(/Ana už má/);
    expect(heroOf(host, guest.sessionId)).toBe("");
  });

  it("neznámý hrdina je odmítnut", async () => {
    const { guest } = await two();
    const err = nextError(guest);
    guest.send("pickHero", { hero: "superman" });
    expect(await err).toMatch(/Neznámý/);
  });

  it("odchod uvolní hrdinu", async () => {
    const { host, guest } = await two();
    guest.send("pickHero", { hero: "zar" });
    await tick();
    await guest.leave();
    await tick();
    host.send("pickHero", { hero: "zar" });
    await tick();
    expect(heroOf(host, host.sessionId)).toBe("zar");
  });

  it("spustit může jen hostitel a jen když mají všichni hrdinu", async () => {
    const { host, guest } = await two();
    host.send("pickHero", { hero: "borek" });
    await tick();
    let err = nextError(host);
    host.send("start");
    expect(await err).toMatch(/nemá hrdinu/);

    guest.send("pickHero", { hero: "mirra" });
    await tick();
    err = nextError(guest);
    guest.send("start");
    expect(await err).toMatch(/hostitel/);
    expect(host.state.phase).toBe("lobby");
  });

  it("start: hra běží, někdo je na tahu, nikdo nový se nepřipojí, hrdinové jsou zamčení", async () => {
    const { host, guest } = await two();
    host.send("pickHero", { hero: "borek" });
    guest.send("pickHero", { hero: "mirra" });
    await tick();
    host.send("start");
    await tick();
    expect(guest.state.phase).toBe("playing");
    expect([host.sessionId, guest.sessionId]).toContain(guest.state.game?.turn?.player);
    await expect(joinCode(host.roomId, "Pozdě")).rejects.toThrow();

    const err = nextError(guest);
    guest.send("pickHero", { hero: "zar" });
    expect(await err).toMatch(/už běží/);
  });

  it("server drží úplný stav hry podle pravidel", async () => {
    const { host, guest } = await two();
    host.send("pickHero", { hero: "kamenec" });
    guest.send("pickHero", { hero: "sedka" });
    await tick();
    host.send("start");
    await tick();
    const room = colyseus.getRoomById(host.roomId) as unknown as { game: { players: Record<string, { hero: string; hp: number }>; deck: unknown[] } };
    expect(room.game.players[host.sessionId]).toMatchObject({ hero: "kamenec", hp: 7 });
    expect(room.game.players[guest.sessionId]).toMatchObject({ hero: "sedka", hp: 5 });
    expect(room.game.deck.length).toBeGreaterThan(20);
  });
});

describe("synchronizace hry na klienty", () => {
  it("po startu má každý klient stejný veřejný stav jako server", async () => {
    const host = await create("Ana");
    const guest = await joinCode(host.roomId, "Bob");
    await tick();
    host.send("pickHero", { hero: "zar" });
    guest.send("pickHero", { hero: "vesna" });
    await tick();
    host.send("start");
    await tick();
    const room = colyseus.getRoomById(host.roomId) as unknown as { game: GameState };
    const expected = publicView(room.game);
    for (const c of [host, guest]) {
      const view = fromWire((c.state as unknown as { game: { toJSON(): WireGame } }).game.toJSON());
      expect(view).toEqual(expected);
      expect(view.players[c.sessionId].hero).toBeTruthy();
      expect(view.board["0,0"].def).toBe("brana");
    }
  });
});
