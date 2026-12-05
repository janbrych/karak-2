import { describe, expect, it } from "vitest";
import {
  START_KEY, pickUp, drop, openChest, castSpell, offerTrade, respondTrade, cancelTrade, totalFame,
} from "../index.ts";
import { K, forceRolls, playing, put } from "../test/fixtures.ts";

describe("sebrat a zahodit", () => {
  it("sebere klíč i zbraň ze své dlaždice zdarma", () => {
    const s = playing(["borek", "mirra", "zar"]);
    s.board[START_KEY].items = ["key", "palcat"];
    expect(pickUp(s, "p1", "key").ok).toBe(true);
    expect(pickUp(s, "p1", "palcat").ok).toBe(true);
    expect(s.players.p1.hasKey).toBe(true);
    expect(s.players.p1.weapons).toEqual(["palcat"]);
    expect(s.board[START_KEY].items).toEqual([]);
    expect(s.turn!.ab).toBe(3);
  });

  it("plný slot: musí vybrat, co zahodí", () => {
    const s = playing(["borek", "mirra", "zar"]);
    const p = s.players.p1;
    p.weapons = ["srp", "srp"];
    s.board[START_KEY].items = ["sekera"];
    const r = pickUp(s, "p1", "sekera");
    expect(r.ok === false && r.error).toMatch(/plný/);
    expect(pickUp(s, "p1", "sekera", "palcat").ok).toBe(false); // palcát nemá
    expect(pickUp(s, "p1", "sekera", "srp").ok).toBe(true);
    expect(p.weapons).toEqual(["srp", "sekera"]);
    expect(s.board[START_KEY].items).toEqual(["srp"]);
  });

  it("druhý klíč nejde, předmět jinde nejde", () => {
    const s = playing(["borek", "mirra", "zar"]);
    s.players.p1.hasKey = true;
    s.board[START_KEY].items = ["key"];
    expect(pickUp(s, "p1", "key").ok).toBe(false);
    expect(pickUp(s, "p1", "jiskra").ok).toBe(false);
  });

  it("zahodit kouzlo ano, relikvii ne", () => {
    const s = playing(["mirra", "borek", "zar"]);
    s.players.p1.relics = ["amulet"];
    expect(drop(s, "p1", "pyl").ok).toBe(true);
    expect(s.board[START_KEY].items).toEqual(["pyl"]);
    expect(drop(s, "p1", "amulet" as never).ok).toBe(false);
    expect(drop(s, "p1", "jiskra").ok).toBe(false);
  });

  it("mimo svůj tah nic", () => {
    const s = playing(["borek", "mirra", "zar"]);
    s.board[START_KEY].items = ["key"];
    expect(pickUp(s, "p2", "key").ok).toBe(false);
  });
});

describe("truhly", () => {
  it("klíčem: 1 AB, +1 slávy, poklad, klíč se spotřebuje", () => {
    const s = playing(["borek", "mirra", "zar"]);
    s.board[START_KEY].chest = true;
    s.players.p1.hasKey = true;
    s.treasureBag = ["kopi"];
    expect(openChest(s, "p1").ok).toBe(true);
    const p = s.players.p1;
    expect(p.hasKey).toBe(false);
    expect(p.weapons).toEqual(["kopi"]);
    expect(p.fame.chests).toBe(1);
    expect(s.board[START_KEY].chest).toBe(false);
    expect(s.turn!.ab).toBe(2);
  });

  it("bez klíče nejde", () => {
    const s = playing(["borek", "mirra", "zar"]);
    s.board[START_KEY].chest = true;
    expect(openChest(s, "p1").ok).toBe(false);
  });

  it("relikvie z truhly = sláva", () => {
    const s = playing(["borek", "mirra", "zar"]);
    s.board[START_KEY].chest = true;
    s.players.p1.hasKey = true;
    s.treasureBag = ["koruna"];
    openChest(s, "p1");
    expect(totalFame(s.players.p1)).toBe(6);
  });

  it("plný slot: poklad zůstane ležet", () => {
    const s = playing(["borek", "mirra", "zar"]);
    s.board[START_KEY].chest = true;
    s.players.p1.hasKey = true;
    s.players.p1.weapons = ["srp", "srp"];
    s.treasureBag = ["sekera"];
    openChest(s, "p1");
    expect(s.board[START_KEY].items).toEqual(["sekera"]);
  });

  it("Šedka: paklíč na 6, jen 1× za tah, AB stojí i neúspěch", () => {
    const s = playing(["sedka", "mirra", "zar"]);
    s.board[START_KEY].chest = true;
    s.treasureBag = ["amulet"];
    forceRolls(s, [5]);
    expect(openChest(s, "p1", { lockpick: true }).ok).toBe(true);
    expect(s.board[START_KEY].chest).toBe(true);
    expect(s.turn!.ab).toBe(2);
    expect(openChest(s, "p1", { lockpick: true }).ok).toBe(false);

    const s2 = playing(["sedka", "mirra", "zar"]);
    s2.board[START_KEY].chest = true;
    s2.treasureBag = ["amulet"];
    forceRolls(s2, [6]);
    openChest(s2, "p1", { lockpick: true });
    expect(s2.board[START_KEY].chest).toBe(false);
    expect(s2.players.p1.relics).toEqual(["amulet"]);
  });

  it("paklíč umí jen Šedka", () => {
    const s = playing(["borek", "mirra", "zar"]);
    s.board[START_KEY].chest = true;
    expect(openChest(s, "p1", { lockpick: true }).ok).toBe(false);
  });
});

describe("kouzla mimo souboj", () => {
  it("Léčivý pyl: +3 životy, pryč jed a kletba", () => {
    const s = playing(["mirra", "borek", "zar"]);
    const p = s.players.p1;
    p.hp = 2; p.poison = 2; p.curse = "mist";
    expect(castSpell(s, "p1", "pyl").ok).toBe(true);
    expect([p.hp, p.poison, p.curse, p.spells]).toEqual([5, 0, null, []]);
  });

  it("Kořenový skok na objevenou svatyni", () => {
    const s = playing(["borek", "mirra", "zar"]);
    put(s, K(3, 3), "svatyne", [0]);
    s.players.p1.spells = ["skok"];
    expect(castSpell(s, "p1", "skok", K(9, 9)).ok).toBe(false);
    expect(castSpell(s, "p1", "skok", K(3, 3)).ok).toBe(true);
    expect(s.players.p1.pos).toBe(K(3, 3));
  });

  it("Čistý vítr: vyčistí okolí, Sporoměr −1, sláva", () => {
    const s = playing(["borek", "mirra", "zar"]);
    put(s, K(0, -1), "chodba", [3], { infected: true });
    put(s, K(1, 0), "chodba", [], { infected: true });
    put(s, K(0, -2), "chodba", [3], { infected: true }); // daleko
    s.spore = 5;
    s.players.p1.spells = ["vitr"];
    castSpell(s, "p1", "vitr");
    expect(s.board[K(0, -1)].infected).toBe(false);
    expect(s.board[K(1, 0)].infected).toBe(false);
    expect(s.board[K(0, -2)].infected).toBe(true);
    expect(s.spore).toBe(4);
    expect(s.players.p1.fame.spores).toBe(1);
  });

  it("bojová kouzla mimo souboj nejdou, Plesnivé ruce blokují", () => {
    const s = playing(["borek", "mirra", "zar"]);
    s.players.p1.spells = ["jiskra", "pyl"];
    expect(castSpell(s, "p1", "jiskra").ok).toBe(false);
    s.players.p1.curse = "hands";
    expect(castSpell(s, "p1", "pyl").ok).toBe(false);
  });
});

describe("výměna", () => {
  function two() {
    const s = playing(["borek", "mirra", "zar"]);
    s.players.p1.weapons = ["palcat"];
    s.players.p2.spells = ["pyl"];
    return s;
  }

  it("oba souhlasí → výměna za 1 AB", () => {
    const s = two();
    expect(offerTrade(s, "p1", "p2", ["palcat"], ["pyl"]).ok).toBe(true);
    expect(respondTrade(s, "p2", true).ok).toBe(true);
    expect(s.players.p1.spells).toEqual(["pyl"]);
    expect(s.players.p2.weapons).toEqual(["palcat"]);
    expect(s.turn!.ab).toBe(2);
  });

  it("odmítnutí nic nestojí", () => {
    const s = two();
    offerTrade(s, "p1", "p2", ["palcat"], ["pyl"]);
    respondTrade(s, "p2", false);
    expect(s.players.p1.weapons).toEqual(["palcat"]);
    expect(s.turn!.ab).toBe(3);
  });

  it("jen na stejné dlaždici a s vlastními předměty", () => {
    const s = two();
    s.players.p2.pos = K(0, -1);
    expect(offerTrade(s, "p1", "p2", ["palcat"], []).ok).toBe(false);
    s.players.p2.pos = START_KEY;
    expect(offerTrade(s, "p1", "p2", ["sekera"], []).ok).toBe(false);
    expect(offerTrade(s, "p1", "p2", [], ["jiskra"]).ok).toBe(false);
  });

  it("nesmí přetéct sloty", () => {
    const s = two();
    s.players.p2.weapons = ["srp", "srp"];
    expect(offerTrade(s, "p1", "p2", ["palcat"], []).ok).toBe(false);
  });

  it("odpovědět může jen adresát, nabídku jde zrušit", () => {
    const s = two();
    offerTrade(s, "p1", "p2", ["palcat"], []);
    expect(respondTrade(s, "p3", true).ok).toBe(false);
    expect(cancelTrade(s, "p1").ok).toBe(true);
    expect(respondTrade(s, "p2", true).ok).toBe(false);
  });
});
