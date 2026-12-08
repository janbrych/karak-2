import { describe, expect, it } from "vitest";
import {
  START_KEY, move, combatRoll, combatReroll, shoot, shootTargets, winChance, attackBonus, enemyStrength,
  totalFame, drawPile, placeTile, RULES, type HeroId, type MonsterId,
} from "../index.ts";
import { K, forceRolls, playing, put } from "../test/fixtures.ts";

/** Brána + doupě s příšerou na (0,-1) + chodba za ním. */
function arena(monster: MonsterId, heroes: HeroId[] = ["borek", "mirra", "zar"]) {
  const s = playing(heroes);
  put(s, K(0, -1), "doupe", [3, 0], { monster });
  put(s, K(0, -2), "chodba", [3]);
  return s;
}

describe("výpočty", () => {
  it("šance odpovídají tabulce v pravidlech", () => {
    expect(Math.round(winChance(0, 5) * 100)).toBe(72);
    expect(Math.round(winChance(2, 9) * 100)).toBe(42);
    expect(Math.round(winChance(6, 11) * 100)).toBe(72);
    expect(Math.round(winChance(10, 5) * 100)).toBe(97); // dvě jedničky
    expect(Math.round(winChance(-5, 11) * 100)).toBe(3); // dvě šestky
  });

  it("bonus: zbraně − jed, kopí proti královně +4", () => {
    const s = playing(["borek", "mirra"]);
    const p = s.players.p1;
    p.weapons = ["palcat", "kopi"];
    p.poison = 1;
    expect(attackBonus(p, false)).toBe(3);
    expect(attackBonus(p, true)).toBe(5);
  });
});

describe("souboj s příšerou", () => {
  it("výhra: příšera zmizí, trofej + sláva, hrdina zůstane, tah končí", () => {
    const s = arena("obr");
    move(s, "p1", K(0, -1));
    forceRolls(s, [6, 5]); // 11 > 10
    const r = combatRoll(s, "p1");
    expect(r.ok).toBe(true);
    expect(s.board[K(0, -1)].monster).toBeNull();
    expect(s.players.p1.trophies).toEqual(["obr"]);
    expect(totalFame(s.players.p1)).toBe(3);
    expect(s.players.p1.pos).toBe(K(0, -1));
    expect(s.turn!.over).toBe(true);
    expect(move(s, "p1", START_KEY).ok).toBe(false);
  });

  it("remíza: ústup bez zranění", () => {
    const s = arena("obr");
    move(s, "p1", K(0, -1));
    forceRolls(s, [5, 5]); // 10 = 10
    combatRoll(s, "p1");
    expect(s.players.p1.pos).toBe(START_KEY);
    expect(s.players.p1.hp).toBe(7);
    expect(s.board[K(0, -1)].monster).toBe("obr");
  });

  it("prohra s obrem: −2 životy a ústup", () => {
    const s = arena("obr");
    move(s, "p1", K(0, -1));
    forceRolls(s, [2, 3]);
    combatRoll(s, "p1");
    expect(s.players.p1.hp).toBe(5);
    expect(s.players.p1.pos).toBe(START_KEY);
  });

  it("dvě šestky vyhrají i proti síle 11, dvě jedničky prohrají i s +10", () => {
    const s = arena("matka");
    move(s, "p1", K(0, -1));
    forceRolls(s, [6, 6]);
    combatRoll(s, "p1");
    expect(s.board[K(0, -1)].monster).toBeNull();

    const s2 = arena("bedla");
    s2.players.p1.weapons = ["sekera", "sekera"];
    s2.players.p1.spells = [];
    move(s2, "p1", K(0, -1));
    forceRolls(s2, [1, 1]);
    combatRoll(s2, "p1");
    expect(s2.board[K(0, -1)].monster).toBe("bedla");
  });

  it("Ohnivá jiskra přidá +3 a spotřebuje se", () => {
    const s = arena("obr");
    s.players.p1.spells = ["jiskra"];
    move(s, "p1", K(0, -1));
    forceRolls(s, [4, 4]); // 8 + 3 = 11 > 10
    combatRoll(s, "p1", { jiskra: true });
    expect(s.board[K(0, -1)].monster).toBeNull();
    expect(s.players.p1.spells).toEqual([]);
  });

  it("jiskra bez kouzla nebo s Plesnivýma rukama nejde", () => {
    const s = arena("obr");
    move(s, "p1", K(0, -1));
    expect(combatRoll(s, "p1", { jiskra: true }).ok).toBe(false);
    s.players.p1.spells = ["jiskra"];
    s.players.p1.curse = "hands";
    expect(combatRoll(s, "p1", { jiskra: true }).ok).toBe(false);
  });

  it("Přehoz osudu: po prohraném hodu čeká na rozhodnutí, nový hod platí", () => {
    const s = arena("obr");
    s.players.p1.spells = ["prehoz"];
    move(s, "p1", K(0, -1));
    forceRolls(s, [1, 2, 6, 5]);
    combatRoll(s, "p1");
    expect(s.turn!.pending).toMatchObject({ kind: "combat", stage: "after", dice: [1, 2] });
    combatReroll(s, "p1", true);
    expect(s.board[K(0, -1)].monster).toBeNull();
    expect(s.players.p1.spells).toEqual([]);
  });

  it("Přehoz nepoužitý → platí původní hod", () => {
    const s = arena("obr");
    s.players.p1.spells = ["prehoz"];
    move(s, "p1", K(0, -1));
    forceRolls(s, [1, 2]);
    combatRoll(s, "p1");
    combatReroll(s, "p1", false);
    expect(s.players.p1.hp).toBe(5);
    expect(s.players.p1.spells).toEqual(["prehoz"]);
  });

  it("jed snižuje útok", () => {
    const s = arena("obr");
    s.players.p1.poison = 1;
    move(s, "p1", K(0, -1));
    forceRolls(s, [6, 5]); // 11 − 1 = 10 = remíza
    combatRoll(s, "p1");
    expect(s.board[K(0, -1)].monster).toBe("obr");
    expect(s.players.p1.pos).toBe(START_KEY);
  });
});

describe("efekty příšer", () => {
  const lose = (monster: MonsterId) => {
    const s = arena(monster);
    move(s, "p1", K(0, -1));
    forceRolls(s, [1, 2]);
    combatRoll(s, "p1");
    return s;
  };
  const win = (monster: MonsterId) => {
    const s = arena(monster);
    move(s, "p1", K(0, -1));
    forceRolls(s, [6, 6]);
    combatRoll(s, "p1");
    return s;
  };

  it("obláček: prohra = jed místo zranění, výhra = zamoří dlaždici", () => {
    const l = lose("oblacek");
    expect(l.players.p1.hp).toBe(7);
    expect(l.players.p1.poison).toBe(1);
    expect(win("oblacek").board[K(0, -1)].infected).toBe(true);
  });

  it("had: −1 život a omráčení", () => {
    const l = lose("had");
    expect(l.players.p1.hp).toBe(6);
    expect(l.players.p1.stunned).toBe(true);
  });

  it("kostlivec upustí klíč, mimik dá poklad", () => {
    expect(win("kostlivec").board[K(0, -1)].items).toEqual(["key"]);
    const m = arena("mimik");
    m.treasureBag = ["amulet"];
    move(m, "p1", K(0, -1));
    forceRolls(m, [6, 6]);
    combatRoll(m, "p1");
    expect(m.players.p1.relics).toEqual(["amulet"]);
    expect(m.players.p1.fame.relics).toBe(2);
  });

  it("plamenná sekera po výhře vyčistí spory", () => {
    const s = arena("bedla");
    s.players.p1.weapons = ["sekera"];
    s.board[K(0, -1)].infected = true;
    s.spore = 3;
    move(s, "p1", K(0, -1));
    forceRolls(s, [6, 6]);
    combatRoll(s, "p1");
    expect(s.board[K(0, -1)].infected).toBe(false);
    expect(s.spore).toBe(2);
    expect(s.players.p1.fame.spores).toBe(1);
  });

  it("pád v souboji: Svatyně/Brána, půlka životů, omráčení, kouzla zůstanou, Sporoměr +1", () => {
    const s = arena("obr", ["vesna", "mirra", "zar"]);
    s.players.p1.hp = 2;
    s.players.p1.spells = ["vitr"];
    s.players.p1.hasKey = true;
    move(s, "p1", K(0, -1));
    forceRolls(s, [1, 2]);
    combatRoll(s, "p1");
    const p = s.players.p1;
    expect(p.pos).toBe(START_KEY);
    expect(p.hp).toBe(3);
    expect(p.stunned).toBe(true);
    expect(p.spells).toEqual([]);
    expect(s.board[START_KEY].items).toEqual(["vitr", "key"]);
    expect(s.spore).toBe(1);
    expect(p.stats.falls).toBe(1);
  });
});

describe("Vesna – Foukačka", () => {
  it("střílí na sousední dlaždici za 1 AB, při prohře se nezraní a nehne", () => {
    const s = arena("obr", ["vesna", "mirra", "zar"]);
    expect(shootTargets(s, "p1")).toEqual([K(0, -1)]);
    expect(shoot(s, "p1", K(0, -1)).ok).toBe(true);
    expect(s.turn!.ab).toBe(2);
    forceRolls(s, [1, 2]);
    combatRoll(s, "p1");
    expect(s.players.p1.hp).toBe(5);
    expect(s.players.p1.pos).toBe(START_KEY);
  });

  it("při výhře zůstane na své dlaždici", () => {
    const s = arena("bedla", ["vesna", "mirra", "zar"]);
    shoot(s, "p1", K(0, -1));
    forceRolls(s, [6, 6]);
    combatRoll(s, "p1");
    expect(s.board[K(0, -1)].monster).toBeNull();
    expect(s.players.p1.pos).toBe(START_KEY);
  });

  it("ostatní hrdinové střílet nemůžou", () => {
    const s = arena("obr");
    expect(shoot(s, "p1", K(0, -1)).ok).toBe(false);
  });
});

describe("Houbová královna", () => {
  function queenArena() {
    const s = playing(["borek", "mirra", "zar"]);
    put(s, K(0, -1), "srdce", [3], { monster: "queen" });
    put(s, K(1, -1), "chodba", [4]); // sousedí s Bránou, ne se Srdcem průchodem
    s.queen.pos = K(0, -1);
    return s;
  }

  it("slábne po zásahu: 10 → 9 → 8", () => {
    const s = queenArena();
    expect(enemyStrength(s, K(0, -1))).toBe(10);
    s.queen.hp = 2;
    expect(enemyStrength(s, K(0, -1))).toBe(9);
    s.queen.hp = 1;
    expect(enemyStrength(s, K(0, -1))).toBe(8);
  });

  it("zásah: −1 život, +2 slávy, ústup, zamoří sousedy", () => {
    const s = queenArena();
    move(s, "p1", K(0, -1));
    forceRolls(s, [6, 5]);
    combatRoll(s, "p1");
    expect(s.queen.hp).toBe(2);
    expect(s.players.p1.fame.queen).toBe(RULES.queen.hitFame);
    expect(s.players.p1.pos).toBe(START_KEY);
    expect(s.board[START_KEY].infected).toBe(false); // Brána se nezamoří
  });

  it("prohra: −2 životy a Sporoměr +1", () => {
    const s = queenArena();
    move(s, "p1", K(0, -1));
    forceRolls(s, [1, 2]);
    combatRoll(s, "p1");
    expect(s.players.p1.hp).toBe(5);
    expect(s.spore).toBe(1);
  });

  it("poslední úder: +5 slávy a konec hry, vyhrává nejvíc slávy", () => {
    const s = queenArena();
    s.queen.hp = 1;
    s.players.p2.fame.trophies = 10;
    move(s, "p1", K(0, -1));
    forceRolls(s, [6, 6]);
    combatRoll(s, "p1");
    expect(s.phase).toBe("ended");
    expect(s.players.p1.fame.queen).toBe(5);
    expect(s.result).toEqual({ kind: "win", winners: ["p2"], lastHit: "p1" });
  });

  it("královna objevená průzkumem → souboj, když na ni hrdina vstoupí", () => {
    const s = playing(["borek", "mirra", "zar"]);
    s.piles.saly = [{ def: "srdce", pattern: 1 }];
    drawPile(s, "p1", "saly");
    placeTile(s, "p1", K(0, 1), 0); // průchod 0 míří na Bránu
    expect(s.queen.pos).toBe(K(0, 1));
    move(s, "p1", K(0, 1));
    forceRolls(s, [1, 2]);
    expect(combatRoll(s, "p1").ok).toBe(true);
    expect(s.players.p1.pos).toBe(START_KEY);
  });
});

describe("Sporoměr na maximu", () => {
  it("prohra v souboji s královnou na 11 → konec hry, všichni prohrávají", () => {
    const s = playing(["borek", "mirra", "zar"]);
    put(s, K(0, -1), "srdce", [3], { monster: "queen" });
    s.spore = 11;
    move(s, "p1", K(0, -1));
    forceRolls(s, [1, 2]);
    combatRoll(s, "p1");
    expect(s.result).toEqual({ kind: "loss" });
    expect(s.phase).toBe("ended");
  });
});
