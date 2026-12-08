import { describe, expect, it } from "vitest";
import {
  startGame, endTurn, endRound, currentPlayer, applyAction, legalActions, RULES, START_KEY, HERO_IDS,
  createRng, int, totalFame, tilesLeft, type GameEvent, type GameState, type HeroId, type LobbyPlayer,
} from "../index.ts";
import { K, forceRolls, playing, put } from "../test/fixtures.ts";

const lobby = (heroes: HeroId[]): LobbyPlayer[] => heroes.map((hero, i) => ({ id: `p${i + 1}`, name: `Hráč ${i + 1}`, hero }));

describe("start hry", () => {
  it("rozehraná hra se všemi hráči na Bráně", () => {
    const { state } = startGame(lobby(["borek", "mirra", "zar"]), 42);
    expect(state.phase).toBe("playing");
    expect(state.round).toBe(1);
    expect(state.order).toHaveLength(3);
    for (const id of state.order) {
      const p = state.players[id];
      expect(p.pos).toBe(START_KEY);
      expect(p.hp).toBe(p.maxHp);
    }
    expect(currentPlayer(state)).toBe(state.order[0]);
    expect(state.turn!.ab).toBe(3);
    expect(tilesLeft(state)).toBe(RULES.deckByPlayers[3] + 1);
  });

  it("2 hráči mají 4 AB", () => {
    expect(startGame(lobby(["borek", "mirra"]), 1).state.turn!.ab).toBe(4);
  });

  it("začínající hráč je náhodný, pořadí zachová sedadla dokola", () => {
    const firsts = new Set<string>();
    for (let seed = 0; seed < 40; seed++) {
      const { state } = startGame(lobby(["borek", "mirra", "zar", "vesna"]), seed);
      firsts.add(state.order[0]);
      const i = Number(state.order[0].slice(1)) - 1;
      expect(state.order).toEqual([0, 1, 2, 3].map((k) => `p${((i + k) % 4) + 1}`));
    }
    expect(firsts.size).toBe(4);
  });

  it("odmítne 1 nebo 6 hráčů a stejného hrdinu dvakrát", () => {
    expect(() => startGame(lobby(["borek"]), 1)).toThrow();
    expect(() => startGame(lobby([...HERO_IDS, "borek"] as HeroId[]), 1)).toThrow();
    expect(() => startGame(lobby(["borek", "borek"]), 1)).toThrow();
  });
});

describe("střídání tahů", () => {
  it("konec tahu předá tah dalšímu, po posledním nové kolo", () => {
    const s = playing(["borek", "mirra", "zar"]);
    expect(endTurn(s, "p2").ok).toBe(false);
    endTurn(s, "p1");
    expect(currentPlayer(s)).toBe("p2");
    endTurn(s, "p2");
    endTurn(s, "p3");
    expect(currentPlayer(s)).toBe("p1");
    expect(s.round).toBe(2);
    expect(s.log.some((e) => e.type === "sporeRoll")).toBe(true);
  });

  it("nejde ukončit tah s nedokončeným rozhodnutím", () => {
    const s = playing(["borek", "mirra", "zar"]);
    put(s, K(0, -1), "doupe", [3], { monster: "bedla" });
    applyAction(s, "p1", { type: "move", to: K(0, -1) });
    expect(endTurn(s, "p1").ok).toBe(false);
  });

  it("omráčený hráč je přeskočen", () => {
    const s = playing(["borek", "mirra", "zar"]);
    s.players.p2.stunned = true;
    endTurn(s, "p1");
    expect(currentPlayer(s)).toBe("p3");
    expect(s.players.p2.stunned).toBe(false);
  });

  it("konec tahu na zamořené dlaždici = jed (kromě Borka)", () => {
    const s = playing(["mirra", "borek", "zar"]);
    put(s, K(0, -1), "chodba", [3], { infected: true });
    s.players.p1.pos = K(0, -1);
    endTurn(s, "p1");
    expect(s.players.p1.poison).toBe(1);
    s.players.p2.pos = K(0, -1);
    endTurn(s, "p2");
    expect(s.players.p2.poison).toBe(0);
  });

  it("nový tah obnoví AB a příznaky", () => {
    const s = playing(["borek", "mirra", "zar"]);
    s.turn!.ab = 0;
    s.turn!.explored = true;
    endTurn(s, "p1");
    expect(s.turn).toMatchObject({ player: "p2", ab: 3, explored: false, over: false, pending: null });
  });
});

describe("konec kola – houba roste", () => {
  it("spory se šíří v padlém směru jen přes průchod", () => {
    const s = playing(["borek", "mirra", "zar"]);
    put(s, K(0, -1), "chodba", [3, 0], { infected: true });
    put(s, K(0, -2), "chodba", [3]);
    put(s, K(1, -2), "chodba", [4]); // soused na hraně 1, ale (0,-1) tam nemá průchod
    forceRolls(s, [1]); // směr 0 = nahoru
    endRound(s, []);
    expect(s.board[K(0, -2)].infected).toBe(true);
    expect(s.board[K(1, -2)].infected).toBe(false);
  });

  it("Brána a Svatyně se nezamoří", () => {
    const s = playing(["borek", "mirra", "zar"]);
    put(s, K(0, 1), "chodba", [0], { infected: true });
    forceRolls(s, [1]); // směr 0 = z (0,1) nahoru na Bránu
    endRound(s, []);
    expect(s.board[START_KEY].infected).toBe(false);
  });

  it("šestka = výtrysk +1, každých 5 zamořených +1", () => {
    const s = playing(["borek", "mirra", "zar"]);
    forceRolls(s, [6]);
    endRound(s, []);
    expect(s.spore).toBe(1);
    for (let i = 1; i <= 5; i++) put(s, K(10 + i * 2, 0), "chodba", [], { infected: true });
    forceRolls(s, [2]);
    endRound(s, []);
    expect(s.spore).toBe(2);
  });

  it("Sporová matka zamoří propojené sousedy", () => {
    const s = playing(["borek", "mirra", "zar"]);
    put(s, K(0, -1), "doupe", [3, 0], { monster: "matka" });
    put(s, K(0, -2), "chodba", [3]);
    forceRolls(s, [4]);
    endRound(s, []);
    expect(s.board[K(0, -2)].infected).toBe(true);
    expect(s.board[START_KEY].infected).toBe(false);
  });

  it("Sporoměr 12 na konci kola = prohra", () => {
    const s = playing(["borek", "mirra", "zar"]);
    s.spore = 11;
    forceRolls(s, [6]);
    const ev: GameEvent[] = [];
    endRound(s, ev);
    expect(s.result).toEqual({ kind: "loss" });
    expect(ev.some((e) => e.type === "gameOver")).toBe(true);
  });
});

describe("celé hry s náhodnými hráči", () => {
  function randomGame(seed: number, heroes: HeroId[]) {
    const { state } = startGame(lobby(heroes), seed);
    const rng = createRng(seed * 7 + 1);
    let steps = 0;
    while (state.phase === "playing" && state.round <= 300 && steps < 20000) {
      const actor = state.turn?.player ?? state.order.find((id) => state.turn?.trade?.to === id)!;
      const acts = legalActions(state, actor);
      expect(acts.length).toBeGreaterThan(0);
      // preferuj „hraní“ před koncem tahu, ať hra postupuje
      const playful = acts.filter((a) => a.type !== "endTurn" && a.type !== "rest" && a.type !== "drop");
      const pickFrom = playful.length && int(rng, 0, 9) < 8 ? playful : acts;
      const a = pickFrom[int(rng, 0, pickFrom.length - 1)];
      const r = applyAction(state, actor, a);
      if (!r.ok) throw new Error(`Legální akce selhala: ${JSON.stringify(a)} → ${r.error}`);
      checkInvariants(state);
      steps++;
    }
    return state;
  }

  function checkInvariants(s: GameState) {
    expect(s.spore).toBeGreaterThanOrEqual(0);
    expect(s.spore).toBeLessThanOrEqual(RULES.sporeMax);
    for (const id of s.order) {
      const p = s.players[id];
      expect(p.hp).toBeGreaterThanOrEqual(1);
      expect(p.hp).toBeLessThanOrEqual(p.maxHp);
      expect(p.weapons.length).toBeLessThanOrEqual(2);
      expect(p.spells.length).toBeLessThanOrEqual(2);
      expect(p.poison).toBeLessThanOrEqual(3);
      expect(s.board[p.pos]).toBeDefined();
    }
    expect(s.queen.hp).toBeGreaterThanOrEqual(0);
  }

  it("200 her 2–5 hráčů: každá legální akce projde, invarianty platí, hry končí", () => {
    let ended = 0;
    let wins = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const n = 2 + (seed % 4);
      const heroes = [...HERO_IDS].sort(() => 0).slice(0, n);
      const rotated = [...heroes.slice(seed % n), ...heroes.slice(0, seed % n)];
      const s = randomGame(seed, rotated);
      if (s.phase === "ended") ended++;
      if (s.result?.kind === "win") {
        wins++;
        const top = Math.max(...s.order.map((id) => totalFame(s.players[id])));
        for (const w of s.result.winners) expect(totalFame(s.players[w])).toBe(top);
      }
    }
    expect(ended).toBeGreaterThanOrEqual(190);
    console.log(`náhodní hráči: ${ended}/200 her skončilo, z toho ${wins} výher`);
  }, 120_000);
});
