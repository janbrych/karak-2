/**
 * Příšery (pravidla 4.0, kap. 6). Ze sáčku se táhnou žetony skupin příšer.
 * Líc: síla. Rub: kořist, kterou dostaneš, když skupinu porazíš.
 */
import type { AmuletId, ItemId } from "./items.ts";

export type MonsterId = "kostlivci" | "zhari" | "slimaci" | "jezdci" | "nosici" | "vily" | "kladivouni" | "stiny";

/** Kořist na rubu žetonu. */
export type LootId = ItemId | "vozik" | "jantar" | "jantar2";

export type MonsterDef = { id: MonsterId; name: string; strength: number; count: number; loot: LootId | "amulet"; text: string };

export const MONSTERS: Record<MonsterId, MonsterDef> = {
  kostlivci: { id: "kostlivci", name: "Plesniví kostlivci", strength: 1, count: 7, loot: "mec", text: "Jejich velitel nosí rezavý meč." },
  zhari: { id: "zhari", name: "Sporoví žháři", strength: 2, count: 6, loot: "jiskra", text: "Kdo je porazí, najde svitek Ohnivé jiskry." },
  slimaci: { id: "slimaci", name: "Stínoví slimáci", strength: 1, count: 5, loot: "prsty", text: "Kradou zásoby – a kouzlo Lepkavé prsty." },
  jezdci: { id: "jezdci", name: "Slimáčí jezdci", strength: 3, count: 5, loot: "jantar", text: "Nesou malý jantar (1 bod)." },
  nosici: { id: "nosici", name: "Kořenoví nosiči", strength: 3, count: 3, loot: "vozik", text: "Táhnou vozík se 3 surovinami." },
  vily: { id: "vily", name: "Bludné víly", strength: 4, count: 5, loot: "amulet", text: "Každá střeží jeden z pěti amuletů." },
  kladivouni: { id: "kladivouni", name: "Kladivouni", strength: 5, count: 1, loot: "kladivo", text: "Jejich velitel má válečné kladivo." },
  stiny: { id: "stiny", name: "Černé stíny", strength: 5, count: 4, loot: "jantar2", text: "Nesou velký jantar (2 body)." },
};

export const MONSTER_IDS = Object.keys(MONSTERS) as MonsterId[];

/** Žeton skupiny příšer. */
export type ArmyToken = { m: MonsterId; loot: LootId };

export function allTokens(amulets: readonly AmuletId[]): ArmyToken[] {
  const out: ArmyToken[] = [];
  for (const def of Object.values(MONSTERS)) {
    for (let i = 0; i < def.count; i++) out.push({ m: def.id, loot: def.loot === "amulet" ? amulets[i % amulets.length] : def.loot });
  }
  return out;
}

export const LOOT_NAMES: Record<"vozik" | "jantar" | "jantar2", { name: string; icon: string; text: string }> = {
  vozik: { name: "Vozík surovin", icon: "🛒", text: "+1 od každé suroviny" },
  jantar: { name: "Malý jantar", icon: "🟠", text: "1 vítězný bod" },
  jantar2: { name: "Velký jantar", icon: "🔶", text: "2 vítězné body" },
};

export const QUEEN_NAME = "Houbová královna";
export const ARCH_JANTAR = { name: "Královský jantar", icon: "💠", vp: 4.5 };
