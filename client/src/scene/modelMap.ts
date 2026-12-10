/** Která věc ze hry používá který model z Blenderu (modely jsou z dřívější sady, nové věci si je půjčují). */
import type { ItemId, MonsterId } from "@game/shared";

export const MONSTER_MODEL: Record<MonsterId | "queen", string> = {
  kostlivci: "kostlivec", zhari: "oblacek", slimaci: "had", jezdci: "bedla", nosici: "obr",
  vily: "mimik", kladivouni: "obr", stiny: "matka", queen: "queen",
};

/** Předmět → uzel `item_<x>` v items.glb. */
export const ITEM_NODE: Record<ItemId, string> = {
  mec: "srp", kladivo: "palcat", jiskra: "jiskra", prsty: "prehoz",
  hojnost: "krystal", slava: "koruna", spech: "lampa", stit: "amulet", obr: "amulet",
};
