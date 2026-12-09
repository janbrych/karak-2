import { describe, expect, it } from "vitest";
import { LOOT, LOOT_IDS, lootDraws } from "../content/loot.ts";
import { buildLootBag, takeLoot } from "./loot.ts";
import { playing } from "../test/fixtures.ts";
import type { GameEvent } from "../types.ts";

describe("kořist z příšer (pravidla 6.3)", () => {
  it("sáček má 38 žetonů, slabá příšera 1 los, silná 2", () => {
    const s = playing(["borek", "mirra"]);
    expect(buildLootBag(s)).toHaveLength(LOOT_IDS.reduce((a, id) => a + LOOT[id].count, 0));
    expect(buildLootBag(s)).toHaveLength(38);
    expect(lootDraws(5)).toBe(1);
    expect(lootDraws(7)).toBe(1);
    expect(lootDraws(8)).toBe(2);
  });

  it("každý žeton něco dá a sáček se po vyprázdnění znovu naplní", () => {
    const s = playing(["borek", "mirra"]);
    const p = s.players.p1;
    const seen = new Set<string>();
    for (let i = 0; i < 45; i++) {
      p.hp = 3; // ať šťáva vždy léčí
      const before = JSON.stringify([p.res, p.fame, p.hp, p.hasKey, p.weapons, p.spells, p.relics, s.board[p.pos].items]);
      const events: GameEvent[] = [];
      seen.add(takeLoot(s, p, "bedla", events));
      expect(events[0]).toMatchObject({ type: "loot", player: "p1", monster: "bedla" });
      expect(JSON.stringify([p.res, p.fame, p.hp, p.hasKey, p.weapons, p.spells, p.relics, s.board[p.pos].items])).not.toBe(before);
    }
    expect(seen.size).toBe(LOOT_IDS.length);
  });

  it("šťáva při plném zdraví dá slávu, druhý klíč zůstane ležet", () => {
    const s = playing(["borek", "mirra"]);
    const p = s.players.p1;
    s.lootBag = ["klic", "klic", "stava"];
    takeLoot(s, p, "bedla", []);
    expect(p.fame.trophies).toBe(1);
    takeLoot(s, p, "bedla", []);
    expect(p.hasKey).toBe(true);
    takeLoot(s, p, "bedla", []);
    expect(s.board[p.pos].items).toContain("key");
  });

  it("poklad: vytáhne předmět ze sáčku pokladů", () => {
    const s = playing(["borek", "mirra"]);
    const p = s.players.p1;
    s.lootBag = ["poklad"];
    s.treasureBag = ["palcat"];
    const events: GameEvent[] = [];
    takeLoot(s, p, "obr", events);
    expect(p.weapons).toContain("palcat");
    expect(events.some((e) => e.type === "item" && e.item === "palcat")).toBe(true);
  });
});
