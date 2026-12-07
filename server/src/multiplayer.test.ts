/**
 * Krok 3.8 a 6.2: celé hry s 2–5 hráči přes skutečný server (každý hráč = vlastní síťový klient).
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { ColyseusTestServer } from "@colyseus/testing";
import { bootOn } from "./test/boot.ts";
import { HERO_IDS, PROTOCOL_VERSION, ROOM_NAME, fromWire, publicView, type Action, type GameState, type WireGame } from "@game/shared";
import { createGameServer } from "./app.ts";

// test hraje bleskově – limit zpráv za sekundu (ochrana proti zahlcení) tu zvednout
process.env.MAX_MSG_PER_S = "100000";

let colyseus: ColyseusTestServer;
beforeAll(async () => { colyseus = await bootOn(createGameServer(), 2598); });
afterAll(async () => { await colyseus.shutdown(); });

const tick = (ms = 120) => new Promise((r) => setTimeout(r, ms));

async function fullGame(players: number, seed: number) {
  const opts = (name: string) => ({ name, protocol: PROTOCOL_VERSION });
  const host = await colyseus.sdk.create(ROOM_NAME, opts("Hráč 1"));
  const rooms = [host];
  for (let i = 2; i <= players; i++) rooms.push(await colyseus.sdk.joinById(host.roomId, opts(`Hráč ${i}`)));

  // každý klient si pamatuje poslední povolené akce; čekání na odpověď serveru
  // po úspěšné akci pošle server „legal“ každému klientovi → čekáme, až dorazí všem
  const legal = new Map<string, Action[]>();
  let pending = 0;
  let waiter: (() => void) | null = null;
  const errors: string[] = [];
  for (const r of rooms) {
    r.onMessage("legal", (acts: Action[]) => { legal.set(r.sessionId, acts); if (--pending <= 0) waiter?.(); });
    r.onMessage("events", () => {});
    r.onMessage("error", (m: { message: string }) => { errors.push(m.message); pending = 0; waiter?.(); });
  }
  await tick();
  rooms.forEach((r, i) => r.send("pickHero", { hero: HERO_IDS[i] }));
  await tick();
  host.send("start");
  await tick();

  const server = colyseus.getRoomById(host.roomId) as unknown as { game: GameState };
  const byId = new Map(rooms.map((r) => [r.sessionId, r]));
  let s = seed;
  const rand = (n: number) => { s = (s * 1103515245 + 12345) % 2 ** 31; return s % n; };

  let actions = 0;
  while (server.game.phase === "playing" && actions < 6000) {
    const actor = server.game.turn?.trade ? server.game.turn.trade.to : server.game.turn!.player;
    const acts = legal.get(actor) ?? [];
    expect(acts.length).toBeGreaterThan(0);
    const playful = acts.filter((a) => a.type !== "endTurn" && a.type !== "rest" && a.type !== "drop");
    const pool = playful.length && rand(10) < 8 ? playful : acts;
    pending = rooms.length;
    const done = new Promise<void>((resolve) => { waiter = resolve; });
    byId.get(actor)!.send("action", pool[rand(pool.length)]);
    await done;
    waiter = null;
    actions++;
  }
  const expected = publicView(server.game);
  const view = (r: (typeof rooms)[number]) => fromWire((r.state as unknown as { game: { toJSON(): WireGame } }).game.toJSON());
  // poslední změny stavu můžou pod zátěží (běžící dev server, boti) dorazit později – čekat max. 5 s
  const synced = () => rooms.every((r) => { try { expect(view(r)).toEqual(expected); return true; } catch { return false; } });
  for (let waited = 0; waited < 5000 && !synced(); waited += 100) await tick(100);
  for (const r of rooms) expect(view(r)).toEqual(expected);
  for (const r of rooms) await r.leave();
  return { actions, errors, phase: server.game.phase, rounds: server.game.round };
}

describe("multiplayer: celé hry přes síť", () => {
  for (const [players, seed] of [[2, 10], [3, 11], [4, 12], [5, 13]] as const) {
    it(`${players} hráči odehrají celou hru, všichni klienti mají na konci stejný stav jako server`, async () => {
      const r = await fullGame(players, seed);
      expect(r.errors).toEqual([]);
      expect(r.phase).toBe("ended");
      console.log(`${players} hráči: ${r.actions} akcí, ${r.rounds} kol`);
    }, 180_000); // server posílá „legal“ až s další změnou stavu (à 50 ms) → stovky akcí trvají desítky sekund
  }
});
