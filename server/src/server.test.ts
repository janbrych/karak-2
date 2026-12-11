import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { ColyseusTestServer } from "@colyseus/testing";
import { bootOn } from "./test/boot.ts";
import {
  GAME_NAME, MAX_PLAYERS, PROTOCOL_VERSION, ROOM_NAME, fromWire, isRoomCode, publicView, type Action, type GameEvent, type GameState, type WireGame,
} from "@game/shared";
import { createGameServer } from "./app.ts";
import { autopilotChoice } from "./rooms/GameRoom.ts";

// autopilot za odpojené hráče v testech hned (ve hře 20 s)
process.env.AUTOPILOT_MS = "250";
process.env.BOT_MS = "20"; // počítačový hráč v testech bez prodlev

let colyseus: ColyseusTestServer;

beforeAll(async () => { colyseus = await bootOn(createGameServer(), 2599); });
afterAll(async () => { await colyseus.shutdown(); });
beforeEach(async () => { await colyseus.cleanup(); });

/** Počkat, až dorazí změny stavu ze serveru. */
const tick = () => new Promise((r) => setTimeout(r, 100));
/** Počkat, až platí podmínka (pod zátěží, např. při běhu všech testů, chodí změny pomaleji). */
async function until(cond: () => boolean, ms = 3000) {
  for (const t0 = Date.now(); !cond() && Date.now() - t0 < ms;) await new Promise((r) => setTimeout(r, 25));
}

const create = (name: string, protocol = PROTOCOL_VERSION) => colyseus.sdk.create(ROOM_NAME, { name, protocol });
const joinCode = (code: string, name: string) => colyseus.sdk.joinById(code, { name, protocol: PROTOCOL_VERSION });
/** Další chybová zpráva, kterou server pošle tomuto klientovi. */
const nextError = (room: { onMessage: (t: string, cb: (m: { message: string }) => void) => unknown }) =>
  new Promise<string>((resolve) => room.onMessage("error", (m) => resolve(m.message)));
const heroOf = (room: { state: { players: Map<string, { hero: string }> } }, id: string) => room.state.players.get(id)?.hero;
const names = (room: { state: { players: Map<string, { name: string }> } }) => [...room.state.players.values()].map((p) => p.name);

/** Veřejný stav hry, jak ho vidí klient. */
const gameOf = (r: { state: unknown }) => fromWire((r.state as { game: { toJSON(): WireGame } }).game.toJSON());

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
    await until(() => bob.state.host === bob.sessionId && names(bob).length === 2);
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
    expect([host.sessionId, guest.sessionId]).toContain(gameOf(guest).turn?.player);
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
    expect(room.game.players[host.sessionId]).toMatchObject({ hero: "kamenec", hp: 5 });
    expect(room.game.players[guest.sessionId]).toMatchObject({ hero: "sedka", hp: 5 });
    expect(room.game.deck.length).toBeGreaterThan(20);
    // kostky a míchání: bezpečná náhoda, ve stavu není seed k předpovědi
    expect((room.game as unknown as { rng: { secure: boolean; seed: number } }).rng).toEqual({ seed: 0, secure: true });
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

describe("akce hráčů přes zprávy", () => {
  type SDKRoom = Awaited<ReturnType<typeof create>>;

  /** Rozehraná hra se 3 hráči; ke každému klientovi poslední přijaté povolené akce. */
  async function playing() {
    const a = await create("Ana");
    const b = await joinCode(a.roomId, "Bob");
    const c = await joinCode(a.roomId, "Cyril");
    const legal = new Map<string, Action[]>();
    for (const r of [a, b, c]) r.onMessage("legal", (acts: Action[]) => legal.set(r.sessionId, acts));
    await tick();
    a.send("pickHero", { hero: "borek" });
    b.send("pickHero", { hero: "mirra" });
    c.send("pickHero", { hero: "zar" });
    await tick();
    a.send("start");
    await tick();
    const server = colyseus.getRoomById(a.roomId) as unknown as { game: GameState };
    const byId = new Map<string, SDKRoom>([[a.sessionId, a], [b.sessionId, b], [c.sessionId, c]]);
    return { a, b, c, legal, server, byId };
  }

  it("hráč na tahu dostane povolené akce, ostatní jen čekají", async () => {
    const { legal, server } = await playing();
    const active = server.game.turn!.player;
    expect(legal.get(active)?.length).toBeGreaterThan(1);
    expect(legal.get(active)).toContainEqual({ type: "endTurn" });
    for (const [id, acts] of legal) if (id !== active) expect(acts).toEqual([]);
  });

  it("konec tahu předá tah dalšímu, všichni dostanou události", async () => {
    const { server, byId } = await playing();
    const active = server.game.turn!.player;
    const next = server.game.order[(server.game.order.indexOf(active) + 1) % 3];
    const got: GameEvent[][] = [];
    for (const r of byId.values()) r.onMessage("events", (ev: GameEvent[]) => got.push(ev));
    byId.get(active)!.send("action", { type: "endTurn" });
    await tick();
    expect(server.game.turn!.player).toBe(next);
    expect(got).toHaveLength(3);
    expect(got[0]).toContainEqual(expect.objectContaining({ type: "turnStart", player: next }));
    for (const r of byId.values()) expect(gameOf(r).turn?.player).toBe(next);
  });

  it("hráč mimo tah nic neudělá, neplatná zpráva je odmítnuta", async () => {
    const { server, byId } = await playing();
    const active = server.game.turn!.player;
    const other = [...byId.keys()].find((id) => id !== active)!;
    let err = nextError(byId.get(other)!);
    byId.get(other)!.send("action", { type: "endTurn" });
    expect(await err).toMatch(/nejsi na tahu/i);

    err = nextError(byId.get(active)!);
    byId.get(active)!.send("action", { type: "move", to: "99,99", ab: 100 });
    expect(await err).toBeTruthy();
    err = nextError(byId.get(active)!);
    byId.get(active)!.send("action", { type: "teleport" });
    expect(await err).toMatch(/Neplatná/);
    expect(server.game.turn!.player).toBe(active);
  });

  it("40 náhodných povolených akcí přes síť: klienti mají pořád stejný stav jako server", async () => {
    const { legal, server, byId } = await playing();
    let seed = 7;
    const rand = (n: number) => { seed = (seed * 1103515245 + 12345) % 2 ** 31; return seed % n; };
    for (let i = 0; i < 40 && server.game.phase === "playing"; i++) {
      const actor = server.game.turn!.player;
      const acts = legal.get(actor)!;
      byId.get(actor)!.send("action", acts[rand(acts.length)]);
      await new Promise((r) => setTimeout(r, 40));
    }
    await tick();
    const expected = publicView(server.game);
    for (const r of byId.values()) {
      expect(fromWire((r.state as unknown as { game: { toJSON(): WireGame } }).game.toJSON())).toEqual(expected);
    }
  });
});

describe("odpojení a návrat", () => {
  type SDKRoom = Awaited<ReturnType<typeof create>>;
  const reconnect = (r: SDKRoom) => colyseus.sdk.reconnect(r.reconnectionToken);
  const gamePlayers = (r: SDKRoom) => new Map(Object.entries(gameOf(r).players));

  async function started() {
    const a = await create("Ana");
    const b = await joinCode(a.roomId, "Bob");
    await tick();
    a.send("pickHero", { hero: "borek" });
    b.send("pickHero", { hero: "mirra" });
    await tick();
    a.send("start");
    await tick();
    const server = colyseus.getRoomById(a.roomId) as unknown as { game: GameState };
    return { a, b, server };
  }

  it("v lobby: po výpadku se hráč vrátí se stejným hrdinou a zůstane hostitelem", async () => {
    const a = await create("Ana");
    const b = await joinCode(a.roomId, "Bob");
    a.send("pickHero", { hero: "zar" });
    await tick();
    const oldId = a.sessionId;
    await a.leave(false); // výpadek, ne odchod
    await tick();
    expect(b.state.players.get(oldId)?.connected).toBe(false);
    const back = await reconnect(a);
    await tick();
    expect(back.sessionId).toBe(oldId);
    expect(b.state.players.get(oldId)).toMatchObject({ connected: true, hero: "zar" });
    expect(b.state.host).toBe(oldId);
  });

  it("ve hře: návrat obnoví stav i povolené akce", async () => {
    const { a, b, server } = await started();
    const active = server.game.turn!.player === a.sessionId ? a : b;
    const other = active === a ? b : a;
    await active.leave(false);
    await tick();
    expect(gamePlayers(other).get(active.sessionId)?.connected).toBe(false);

    const legal = new Promise<Action[]>((resolve) => {
      void reconnect(active).then((back) => back.onMessage("legal", (acts: Action[]) => resolve(acts)));
    });
    const acts = await legal;
    expect(acts).toContainEqual({ type: "endTurn" });
    await tick();
    expect(gamePlayers(other).get(active.sessionId)?.connected).toBe(true);
    expect(server.game.turn!.player).toBe(active.sessionId); // autopilot za něj nehrál
  });

  it("odpojený hráč na tahu: po chvíli za něj autopilot ukončí tah", async () => {
    const { a, b, server } = await started();
    const active = server.game.turn!.player === a.sessionId ? a : b;
    const other = active === a ? b : a;
    await active.leave(false);
    await tick();
    // ostatní vidí odpočet: za koho a za jak dlouho (vylepšení 9)
    const s = other.state as unknown as { autopilotFor: string; autopilotMs: number; autopilotSeq: number };
    expect(s.autopilotFor).toBe(active.sessionId);
    expect(s.autopilotMs).toBe(250);
    expect(s.autopilotSeq).toBeGreaterThan(0);
    await new Promise((r) => setTimeout(r, 600));
    expect(server.game.turn!.player).toBe(other.sessionId);
    await tick();
    expect(s.autopilotFor).toBe(""); // na tahu je připojený hráč → žádný odpočet
  });

  it("hráč, který hru opustí tlačítkem, v ní zůstane jako odpojený a hra jde dál", async () => {
    const { a, b, server } = await started();
    const active = server.game.turn!.player === a.sessionId ? a : b;
    const other = active === a ? b : a;
    await active.leave(); // odchod se souhlasem
    await new Promise((r) => setTimeout(r, 600));
    expect(server.game.players[active.sessionId].connected).toBe(false);
    expect(server.game.turn!.player).toBe(other.sessionId);
  });

  it("autopilot vybírá rychlé a bezpečné akce", () => {
    expect(autopilotChoice([{ type: "move", to: "0,-1" }, { type: "endTurn" }])).toEqual({ type: "endTurn" });
    expect(autopilotChoice([{ type: "combatSpell" }, { type: "combatFinish" }])).toEqual({ type: "combatFinish" });
    expect(autopilotChoice([{ type: "combatRoll", use: [0] }, { type: "combatRoll", use: [] }])).toEqual({ type: "combatRoll", use: [0] });
    expect(autopilotChoice([{ type: "combatThrow" }, { type: "combatThrow", all: true }])).toEqual({ type: "combatThrow", all: true });
    expect(autopilotChoice([])).toBeNull();
  });
});

describe("rychlé reakce (vylepšení 6)", () => {
  it("reakce dorazí všem, spam a neznámé znaky se zahodí", async () => {
    const host = await create("Ana");
    const guest = await joinCode(host.roomId, "Bob");
    const got: { player: string; emoji: string }[] = [];
    guest.onMessage("emote", (m: { player: string; emoji: string }) => got.push(m));
    host.onMessage("emote", () => {});
    await tick();
    host.send("emote", { emoji: "🔥" });
    host.send("emote", { emoji: "😂" }); // hned po sobě → zahozeno
    host.send("emote", { emoji: "<script>" });
    await tick();
    expect(got).toEqual([{ player: host.sessionId, emoji: "🔥" }]);
  });
});

describe("počítačový hráč (vylepšení 8)", () => {
  type P = { name: string; hero: string; bot: boolean };
  const players = (room: { state: unknown }) => [...(room.state as { players: Map<string, P> }).players.entries()];

  it("hostitel přidá a odebere počítač, host ostatní ne", async () => {
    const host = await create("Ana");
    const guest = await joinCode(host.roomId, "Bob");
    host.send("pickHero", { hero: "mirra" });
    await tick();
    host.send("addBot");
    await tick();
    const bots = players(host).filter(([, p]) => p.bot);
    expect(bots).toHaveLength(1);
    expect(bots[0][1].name).toMatch(/^Počítač/);
    expect(bots[0][1].hero).toBe("borek"); // první volný hrdina
    const err = nextError(guest);
    guest.send("addBot");
    expect(await err).toMatch(/hostitel/);
    host.send("removeBot", { id: bots[0][0] });
    host.send("removeBot", { id: guest.sessionId }); // člověka odebrat nejde
    await tick();
    expect(players(host).map(([, p]) => p.name)).toEqual(["Ana", "Bob"]);
  });

  it("hra sám proti počítači: počítače hned v lobby, místnost zamčená, hrdinu počítači jde vzít", async () => {
    const host = await colyseus.sdk.create(ROOM_NAME, { name: "Ana", protocol: PROTOCOL_VERSION, solo: 2 });
    await tick();
    expect((host.state as unknown as { solo: boolean }).solo).toBe(true);
    const bots = players(host).filter(([, p]) => p.bot);
    expect(bots.map(([, p]) => p.hero)).toEqual(["mirra", "borek"]);
    await expect(joinCode(host.roomId, "Bob")).rejects.toThrow();
    host.send("pickHero", { hero: "borek" }); // má ho počítač → ten si vezme jiného
    await tick();
    const heroes = players(host).map(([, p]) => p.hero);
    expect(heroes[0]).toBe("borek");
    expect(new Set(heroes).size).toBe(3);
  });

  it("do plné hry (s počítači) se člověk nepřipojí", async () => {
    const host = await create("Ana");
    for (let i = 1; i < MAX_PLAYERS; i++) host.send("addBot");
    await tick();
    expect(players(host)).toHaveLength(MAX_PLAYERS);
    await expect(joinCode(host.roomId, "Bob")).rejects.toThrow(/plná/);
  });

  it("sám s počítačem: počítač odehraje své tahy a hra jde dál", async () => {
    const host = await create("Ana");
    let legal: Action[] = [];
    host.onMessage("legal", (acts: Action[]) => { legal = acts; });
    host.onMessage("events", () => {});
    host.send("pickHero", { hero: "zar" });
    host.send("addBot");
    await tick();
    host.send("start");
    await tick();
    const server = colyseus.getRoomById(host.roomId) as unknown as { game: GameState };
    const botId = server.game.order.find((id) => id !== host.sessionId)!;
    // člověk vždy jen ukončí tah; počítač hraje sám – po pár kolech musí mít za sebou akce
    for (let round = 0; round < 4; round++) {
      for (let i = 0; i < 100 && server.game.turn?.player !== host.sessionId; i++) await tick();
      expect(server.game.turn?.player).toBe(host.sessionId);
      const end = legal.find((a) => a.type === "endTurn") ?? autopilotChoice(legal);
      host.send("action", end);
      await tick();
    }
    expect(server.game.round).toBeGreaterThanOrEqual(4);
    expect(server.game.log.some((e) => "player" in e && e.player === botId && e.type !== "turnStart")).toBe(true);
  }, 30_000);
});
