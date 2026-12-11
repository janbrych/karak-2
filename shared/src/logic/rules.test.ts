import { describe, expect, it } from "vitest";
import {
  applyAction, armyStrength, buildDeck, buildBag, createRng, exploreRotations, fame, legalActions, maskOf,
  publicView, RULES, TILES, winChance, type CombatPending, type GameState,
} from "../index.ts";
import { ALL, K, army, forceFaces, playing, put } from "../test/fixtures.ts";

const act = (s: GameState, id: string, a: Parameters<typeof applyAction>[2]) => {
  const r = applyAction(s, id, a);
  if (!r.ok) throw new Error(r.error);
  return r.events;
};

describe("příprava", () => {
  it("balíček: nahoře 18 dílků I. stupně, dole 10 dílků II. stupně s doupětem", () => {
    const d = buildDeck(createRng(1));
    expect(d).toHaveLength(28);
    expect(d.slice(0, 18).every((c) => TILES[c.def].tier === 1)).toBe(true);
    expect(d.slice(18).every((c) => TILES[c.def].tier === 2)).toBe(true);
    expect(d.filter((c) => c.def === "srdce")).toHaveLength(1);
  });

  it("sáček: 36 skupin příšer, víly nesou 5 různých amuletů", () => {
    const bag = buildBag(createRng(1));
    expect(bag).toHaveLength(36);
    expect(new Set(bag.filter((t) => t.m === "vily").map((t) => t.loot)).size).toBe(5);
  });

  it("veřejný pohled neprozradí balíček ani sáček", () => {
    const s = playing(["borek", "mirra"]);
    const v = publicView(s) as Record<string, unknown>;
    expect(v.deck).toBeUndefined();
    expect(v.bag).toBeUndefined();
    expect(v.deck1).toBe(18);
    expect(v.bagLeft).toBe(36);
  });

  it("natočení: nový dílek musí mít volnou hranu zpátky", () => {
    const card = { def: "skaly" as const, pattern: maskOf([0, 2, 4]) };
    for (const r of exploreRotations(card, 0)) expect(((card.pattern << r) | (card.pattern >> (6 - r))) & (1 << 3)).toBeTruthy();
  });
});

describe("tah a akce", () => {
  it("2 akce, před každou 1 krok; pohyb bez akce spálí slot", () => {
    const s = playing(["borek", "mirra"]);
    put(s, K(0, -1), "louka");
    put(s, K(0, -2), "les");
    put(s, K(0, -3), "skaly");
    act(s, "p1", { type: "move", to: K(0, -1) });
    act(s, "p1", { type: "move", to: K(0, -2) }); // spálí 1. akci
    expect(s.turn!.actions).toBe(1);
    act(s, "p1", { type: "gather" });
    expect(s.players.p1.res.drevo).toBe(1);
    expect(s.turn!.actions).toBe(0);
    expect(legalActions(s, "p1").some((a) => a.type === "move")).toBe(false);
  });

  it("Šedka se smí před akcí pohnout o 2 dílky", () => {
    const s = playing(["sedka", "mirra"]);
    put(s, K(0, -1), "louka");
    put(s, K(0, -2), "les");
    act(s, "p1", { type: "move", to: K(0, -1) });
    act(s, "p1", { type: "move", to: K(0, -2) });
    expect(s.turn!.actions).toBe(2);
  });

  it("přes rokli se nechodí", () => {
    const s = playing(["borek", "mirra"]);
    put(s, K(0, -1), "louka", [0, 1, 2, 4, 5]); // hrana 3 (k Bráně) je rokle
    expect(legalActions(s, "p1").some((a) => a.type === "move" && a.to === K(0, -1))).toBe(false);
  });

  it("sběr jen 1× za tah z dílku, ne na dílku s městem", () => {
    const s = playing(["kamenec", "mirra"]);
    put(s, K(0, -1), "louka_les");
    s.players.p1.pos = K(0, -1);
    act(s, "p1", { type: "gather" });
    expect(s.players.p1.res).toEqual({ houby: 2, drevo: 1, kamen: 0 }); // Kamenec +1
    expect(legalActions(s, "p1").some((a) => a.type === "gather")).toBe(false);
  });
});

describe("průzkum a bitva", () => {
  it("průzkum: vstoupí na nový dílek, vytáhne příšery a bojuje", () => {
    const s = playing(["borek", "mirra"]);
    act(s, "p1", { type: "explore", edge: 0 });
    if (s.turn!.pending?.kind === "rotateTile") act(s, "p1", { type: "rotateTile", rotation: s.turn!.pending.allowedRotations[0] });
    expect(s.players.p1.pos).toBe(K(0, -1));
    expect(s.board[K(0, -1)].armies).toHaveLength(1);
    expect(s.turn!.pending?.kind).toBe("combat");
  });

  it("výhra: kořist z rubu žetonu, sláva = síla skupiny, tah končí", () => {
    const s = playing(["mirra", "borek"]);
    put(s, K(0, -1), "louka", ALL, { armies: [army("jezdci", "jantar"), army("kostlivci", "mec")] });
    s.players.p1.units = ["mag", "mag"];
    act(s, "p1", { type: "move", to: K(0, -1) });
    forceFaces(s, [5, 5, 5]); // hrdina 3, mágové 3+3 = 9 ≥ 4
    act(s, "p1", { type: "combatRoll", use: [0, 1] });
    act(s, "p1", { type: "combatThrow", all: true });
    const p = s.players.p1;
    expect(s.board[K(0, -1)].armies).toHaveLength(0);
    expect(p.vp).toBe(1);
    expect(p.weapons).toEqual(["mec"]);
    expect(fame(p)).toBe(4);
    expect(s.turn!.over).toBe(true);
  });

  it("kostky se hází jedna po druhé: hrdina, pak oddíly; po poslední se bitva vyhodnotí", () => {
    const s = playing(["mirra", "borek"]);
    put(s, K(0, -1), "louka", ALL, { armies: [army("kostlivci", "mec")] });
    s.players.p1.units = ["skret", "mag"];
    act(s, "p1", { type: "move", to: K(0, -1) });
    forceFaces(s, [2, 5, 5]);
    act(s, "p1", { type: "combatRoll", use: [0, 1] });
    const c = () => s.turn!.pending as CombatPending;
    expect(c().stage).toBe("rolling");
    expect(c().dice).toEqual([]);
    expect(legalActions(s, "p1")).toEqual([{ type: "combatThrow" }, { type: "combatThrow", all: true }]);
    act(s, "p1", { type: "combatThrow" });
    expect(c().dice).toEqual([{ unit: "hero", face: 2 }]);
    act(s, "p1", { type: "combatThrow" });
    expect(c().dice.map((d) => d.unit)).toEqual(["hero", "skret"]);
    expect(legalActions(s, "p1")).toEqual([{ type: "combatThrow" }]); // zbývá jedna kostka
    act(s, "p1", { type: "combatThrow" });
    expect(s.turn!.pending).toBeNull();
    expect(s.board[K(0, -1)].armies).toHaveLength(0);
    expect(applyAction(s, "p1", { type: "combatThrow" }).ok).toBe(false);
  });

  it("prohra: ústup zpátky, příšery zůstanou, lebky zraní a zabijí oddíly", () => {
    const s = playing(["mirra", "borek"]);
    put(s, K(0, -1), "louka", ALL, { armies: [army("stiny")] });
    s.players.p1.units = ["skret"];
    act(s, "p1", { type: "move", to: K(0, -1) });
    forceFaces(s, [1, 0]); // hrdina lebka, skřet lebka
    act(s, "p1", { type: "combatRoll", use: [0] });
    act(s, "p1", { type: "combatThrow", all: true });
    const p = s.players.p1;
    expect(p.pos).toBe(K(0, 0));
    expect(p.hp).toBe(4);
    expect(p.units).toEqual([]);
    expect(s.board[K(0, -1)].armies).toHaveLength(1);
  });

  it("dvojitá lebka: −2 životy, bída a mor pro nejbohatšího soupeře", () => {
    const s = playing(["mirra", "borek"]);
    put(s, K(0, -1), "louka", ALL, { armies: [army("kostlivci")] });
    s.players.p2.res = { houby: 2, drevo: 0, kamen: 1 };
    s.players.p2.city = K(0, -1);
    act(s, "p1", { type: "move", to: K(0, -1) });
    forceFaces(s, [0]);
    act(s, "p1", { type: "combatRoll", use: [] });
    act(s, "p1", { type: "combatThrow", all: true });
    expect(s.players.p1.hp).toBe(3);
    expect(s.players.p2.res).toEqual({ houby: 1, drevo: 0, kamen: 0 });
    expect(s.plague).toBe("p2");
  });

  it("jiskra po hodu: +1 (Žár +2)", () => {
    const s = playing(["zar", "borek"]);
    put(s, K(0, -1), "louka", ALL, { armies: [army("jezdci")] });
    act(s, "p1", { type: "move", to: K(0, -1) });
    forceFaces(s, [2]); // 1 meč
    act(s, "p1", { type: "combatRoll", use: [] });
    act(s, "p1", { type: "combatThrow", all: true });
    act(s, "p1", { type: "combatSpell" });
    act(s, "p1", { type: "combatFinish" });
    expect(s.board[K(0, -1)].armies).toHaveLength(0);
  });

  it("bezvědomí: 0 životů → další tah jen nabere 3 životy", () => {
    const s = playing(["mirra", "borek"]);
    put(s, K(0, -1), "louka", ALL, { armies: [army("stiny")] });
    s.players.p1.hp = 1;
    act(s, "p1", { type: "move", to: K(0, -1) });
    forceFaces(s, [1]);
    act(s, "p1", { type: "combatRoll", use: [] });
    act(s, "p1", { type: "combatThrow", all: true });
    expect(s.players.p1.out).toBe(true);
    act(s, "p1", { type: "endTurn" });
    act(s, "p2", { type: "endTurn" });
    expect(s.players.p1.hp).toBe(3);
    expect(s.turn!.player).toBe("p2");
  });

  it("královna: síla 10 + stráže, útok nad 10 sundá stráž, výhra ukončí hru", () => {
    const s = playing(["mirra", "borek"]);
    put(s, K(0, -1), "srdce");
    s.queen.pos = K(0, -1);
    expect(s.queen.guards).toBe(RULES.queen.guards[2]);
    s.players.p1.units = ["mag", "mag", "mag"];
    s.players.p1.weapons = ["kladivo"];
    act(s, "p1", { type: "move", to: K(0, -1) });
    forceFaces(s, [5, 5, 5, 3]); // 3 + 3+3+2 + 2 = 13 < 15
    act(s, "p1", { type: "combatRoll", use: [0, 1, 2] });
    act(s, "p1", { type: "combatThrow", all: true });
    expect(s.queen.guards).toBe(4);
    expect(s.players.p1.hp).toBe(4); // +1 zranění navíc
    expect(s.players.p1.pos).toBe(K(0, 0));
    s.turn = { ...s.turn!, player: "p1", over: false, actions: 2, moved: 0, pending: null };
    s.players.p1.units = ["mag", "mag", "mag", "obr"];
    act(s, "p1", { type: "move", to: K(0, -1) });
    forceFaces(s, [5, 5, 5, 5, 5]);
    act(s, "p1", { type: "combatRoll", use: [0, 1, 2, 3] });
    act(s, "p1", { type: "combatThrow", all: true });
    expect(s.phase).toBe("ended");
    expect(s.players.p1.vp).toBe(4.5);
    expect(s.result?.winners).toEqual(["p1"]);
  });
});

describe("město", () => {
  it("založení za 2 dřeva, stavba víc budov v jedné akci, nábor do limitu slávy", () => {
    const s = playing(["mirra", "borek"]);
    put(s, K(0, -1), "louka");
    const p = s.players.p1;
    p.pos = K(0, -1);
    p.res = { houby: 5, drevo: 5, kamen: 5 };
    p.fameBase = 2;
    act(s, "p1", { type: "city" });
    expect(p.city).toBe(K(0, -1));
    expect(p.res.drevo).toBe(3);
    act(s, "p1", { type: "build", building: "kasarna" });
    act(s, "p1", { type: "build", building: "vez" });
    expect(s.turn!.actions).toBe(0); // obě budovy v jedné akci
    s.turn!.actions = 1;
    act(s, "p1", { type: "train", unit: "skret" });
    act(s, "p1", { type: "train", unit: "mag" });
    expect(p.units).toEqual(["skret", "mag"]);
    expect(legalActions(s, "p1").some((a) => a.type === "train")).toBe(false); // sláva 2
    act(s, "p1", { type: "dismiss", unit: "skret" });
    expect(legalActions(s, "p1").some((a) => a.type === "train")).toBe(true);
  });

  it("stáj: akce navíc hned; korouhve: +2 sláva", () => {
    const s = playing(["mirra", "borek"]);
    put(s, K(0, -1), "louka");
    const p = s.players.p1;
    p.pos = K(0, -1);
    p.city = K(0, -1);
    p.res = { houby: 9, drevo: 9, kamen: 9 };
    act(s, "p1", { type: "build", building: "staj" });
    expect(s.turn!.actions).toBe(2);
    act(s, "p1", { type: "build", building: "korouhve" });
    expect(fame(p)).toBe(2);
  });

  it("Brána: plné životy a konec moru", () => {
    const s = playing(["borek", "mirra"]);
    s.players.p1.hp = 1;
    s.plague = "p1";
    act(s, "p1", { type: "cure" });
    expect(s.players.p1.hp).toBe(5);
    expect(s.plague).toBeNull();
  });
});

describe("předměty", () => {
  it("plný inventář: kořist zůstane ležet a jde zvednout výměnou", () => {
    const s = playing(["mirra", "borek"]);
    put(s, K(0, -1), "louka", ALL, { armies: [army("vily", "stit")] });
    const p = s.players.p1;
    p.amulet = "hojnost";
    p.units = ["mag", "mag"];
    act(s, "p1", { type: "move", to: K(0, -1) });
    forceFaces(s, [5, 5, 5]);
    act(s, "p1", { type: "combatRoll", use: [0, 1] });
    act(s, "p1", { type: "combatThrow", all: true });
    expect(s.board[K(0, -1)].items).toEqual(["stit"]);
    act(s, "p1", { type: "endTurn" });
    act(s, "p2", { type: "endTurn" });
    act(s, "p1", { type: "pickUp", item: "stit", replace: "hojnost" });
    expect(p.amulet).toBe("stit");
    expect(s.board[K(0, -1)].items).toEqual(["hojnost"]);
  });

  it("Lepkavé prsty seberou 2 suroviny bez akce", () => {
    const s = playing(["mirra", "borek"]);
    s.players.p1.spells = ["prsty"];
    s.players.p2.res = { houby: 3, drevo: 1, kamen: 0 };
    act(s, "p1", { type: "steal", target: "p2" });
    expect(s.players.p1.res.houby).toBe(2);
    expect(s.turn!.actions).toBe(2);
  });

  it("šance na výhru sedí s hodem", () => {
    const s = playing(["mirra", "borek"]);
    expect(winChance(s.players.p1, [], 1)).toBeCloseTo(4 / 6);
    expect(winChance(s.players.p1, [], 3)).toBeCloseTo(1 / 6);
    expect(armyStrength([army("stiny"), army("kostlivci")])).toBe(6);
  });
});
