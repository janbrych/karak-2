import { describe, expect, it } from "vitest";
import {
  START_KEY, applyAction, attackBonus, botChoice, fall, legalActions, parseAction, publicView, endTurn,
  type GameEvent, type GameState,
} from "../index.ts";
import { K, playing, put } from "../test/fixtures.ts";

/** Hráč p1 stojí na dlaždici `def` vedle Brány. */
function on(def: Parameters<typeof put>[2], extra = {}): GameState {
  const s = playing(["borek", "mirra", "zar"]);
  put(s, K(0, -1), def, [3], extra);
  s.players.p1.pos = K(0, -1);
  return s;
}
const act = (s: GameState, a: Parameters<typeof applyAction>[2], who = "p1") => applyAction(s, who, a);

describe("těžba", () => {
  it("háj dává houby, potok krystaly, ubývají zásoby a AB", () => {
    const s = on("haj");
    expect(act(s, { type: "mine" }).ok).toBe(true);
    expect(s.players.p1.res).toEqual({ houby: 1, krystaly: 0 });
    expect(s.board[K(0, -1)].stock).toBe(3);
    expect(s.turn!.ab).toBe(2);
    const t = on("potok");
    act(t, { type: "mine" });
    expect(t.players.p1.res.krystaly).toBe(1);
  });

  it("netěží se na jiné dlaždici, bez zásob, na zamořené a bez AB", () => {
    expect(act(on("chodba"), { type: "mine" }).ok).toBe(false);
    expect(act(on("haj", { stock: 0 }), { type: "mine" }).ok).toBe(false);
    const inf = on("haj", { infected: true });
    expect(act(inf, { type: "mine" })).toMatchObject({ ok: false, error: expect.stringContaining("spal") });
    const s = on("haj");
    s.turn!.ab = 0;
    expect(legalActions(s, "p1").some((a) => a.type === "mine")).toBe(false);
  });
});

describe("stavby", () => {
  it("postaví Tábor za suroviny na volné dlaždici, druhý stejný už ne", () => {
    const s = on("chodba");
    s.players.p1.res = { houby: 5, krystaly: 0 };
    expect(legalActions(s, "p1")).toContainEqual({ type: "build", building: "tabor" });
    expect(legalActions(s, "p1")).not.toContainEqual({ type: "build", building: "kovarna" }); // chybí krystaly
    expect(act(s, { type: "build", building: "tabor" }).ok).toBe(true);
    expect(s.board[K(0, -1)].building).toEqual({ kind: "tabor", owner: "p1" });
    expect(s.players.p1.res.houby).toBe(3);
    expect(s.players.p1.built).toEqual(["tabor"]);
    expect(s.turn!.ab).toBe(2);
    // jinde podruhé Tábor ne
    put(s, K(0, -2), "chodba", [3, 0]);
    s.players.p1.pos = K(0, -2);
    expect(act(s, { type: "build", building: "tabor" }).ok).toBe(false);
  });

  it("nestaví se na Bráně, Svatyni, s příšerou, truhlou, zamořením ani na cizí budově", () => {
    const s = playing(["borek", "mirra", "zar"]);
    s.players.p1.res = { houby: 9, krystaly: 9 };
    expect(act(s, { type: "build", building: "tabor" }).ok).toBe(false); // Brána
    for (const extra of [{ monster: "had" as const }, { chest: true }, { infected: true }, { building: { kind: "tabor" as const, owner: "p2" } }]) {
      const t = on("sin", extra);
      t.players.p1.res = { houby: 9, krystaly: 9 };
      expect(act(t, { type: "build", building: "kasarna" }).ok).toBe(false);
    }
    const sv = on("svatyne");
    sv.players.p1.res = { houby: 9, krystaly: 9 };
    expect(act(sv, { type: "build", building: "kasarna" }).ok).toBe(false);
  });

  it("Kovárna dává +1 k útoku", () => {
    const s = on("chodba");
    const before = attackBonus(s.players.p1, false);
    s.players.p1.res = { houby: 1, krystaly: 2 };
    act(s, { type: "build", building: "kovarna" });
    expect(attackBonus(s.players.p1, false)).toBe(before + 1);
  });

  it("konec tahu ve vlastním Táboře léčí, po pádu se hrdina probere v Táboře", () => {
    const s = on("chodba", { building: { kind: "tabor", owner: "p1" } });
    s.players.p1.built = ["tabor"];
    s.players.p1.hp = 2;
    endTurn(s, "p1");
    expect(s.players.p1.hp).toBe(3);
    const p = s.players.p1;
    p.pos = START_KEY;
    p.units = ["skret"];
    fall(s, p, []);
    expect(p.pos).toBe(K(0, -1));
    expect(p.units).toEqual([]); // družina se rozuteče
  });
});

describe("družina", () => {
  function barracks(): GameState {
    const s = on("sin", { building: { kind: "kasarna", owner: "p1" } });
    s.players.p1.built = ["kasarna"];
    s.players.p1.res = { houby: 4, krystaly: 3 };
    return s;
  }

  it("cvičí se jen ve vlastních Kasárnách, max. 2 jednotky", () => {
    const s = barracks();
    expect(legalActions(s, "p1").filter((a) => a.type === "train")).toEqual([
      { type: "train", unit: "skret" }, { type: "train", unit: "golem" },
    ]);
    expect(act(s, { type: "train", unit: "golem" }).ok).toBe(true);
    expect(act(s, { type: "train", unit: "skret" }).ok).toBe(true);
    expect(s.players.p1.units).toEqual(["golem", "skret"]);
    expect(s.players.p1.res).toEqual({ houby: 2, krystaly: 0 });
    expect(act(s, { type: "train", unit: "skret" })).toMatchObject({ ok: false, error: expect.stringContaining("plná") });
    const foreign = on("sin", { building: { kind: "kasarna", owner: "p2" } });
    foreign.players.p1.res = { houby: 4, krystaly: 3 };
    expect(act(foreign, { type: "train", unit: "skret" }).ok).toBe(false);
  });

  it("jednotky přidávají sílu, golem při prohře schytá zásah, skřet padne", async () => {
    const { forceRolls } = await import("../test/fixtures.ts");
    const s = playing(["borek", "mirra", "zar"]);
    put(s, K(0, -1), "doupe", [3], { monster: "obr" });
    const p = s.players.p1;
    const base = attackBonus(p, false);
    p.units = ["golem", "skret"];
    expect(attackBonus(p, false)).toBe(base + 3);
    // jistá prohra (dvě jedničky): golem se rozpadne, hrdina bez zranění
    act(s, { type: "move", to: K(0, -1) });
    forceRolls(s, [1, 1]);
    const hp = p.hp;
    const res = act(s, { type: "combatRoll" });
    expect(res.ok && res.events.some((e: GameEvent) => e.type === "unitLost" && e.unit === "golem" && e.saved)).toBe(true);
    expect(p.hp).toBe(hp);
    expect(p.units).toEqual(["skret"]);
  });

  it("bez golema padne skřet a hrdina dostane zásah", async () => {
    const { forceRolls } = await import("../test/fixtures.ts");
    const s = playing(["borek", "mirra", "zar"]);
    put(s, K(0, -1), "doupe", [3], { monster: "obr" });
    const p = s.players.p1;
    p.units = ["skret", "skret"];
    act(s, { type: "move", to: K(0, -1) });
    forceRolls(s, [1, 1]);
    const hp = p.hp;
    act(s, { type: "combatRoll" });
    expect(p.units).toEqual(["skret"]);
    expect(p.hp).toBeLessThan(hp);
  });
});

describe("protokol, pohled a bot", () => {
  it("parseAction přijme jen známé budovy a jednotky", () => {
    expect(parseAction({ type: "mine", extra: 1 })).toEqual({ type: "mine" });
    expect(parseAction({ type: "build", building: "tabor" })).toEqual({ type: "build", building: "tabor" });
    expect(parseAction({ type: "build", building: "hrad" })).toBeNull();
    expect(parseAction({ type: "train", unit: "golem" })).toEqual({ type: "train", unit: "golem" });
    expect(parseAction({ type: "train", unit: 3 })).toBeNull();
  });

  it("veřejný pohled ukazuje suroviny, družinu a budovy", () => {
    const s = on("haj", { building: { kind: "tabor", owner: "p1" } });
    s.players.p1.res.houby = 2;
    const v = publicView(s);
    expect(v.players.p1.res.houby).toBe(2);
    expect(v.board[K(0, -1)]).toMatchObject({ stock: 4, building: { kind: "tabor", owner: "p1" } });
  });

  it("bot na háji těží a za suroviny staví", () => {
    const s = on("haj");
    expect(botChoice(s, "p1", () => 0)).toEqual({ type: "mine" });
    s.players.p1.res = { houby: 2, krystaly: 0 };
    expect(botChoice(s, "p1", () => 0)).toEqual({ type: "build", building: "tabor" });
  });
});
