/**
 * Předměty – kořist z příšer (pravidla 4.0, kap. 9).
 * Inventář: 2 zbraně, 3 kouzla, 1 amulet. Co se nevejde, zůstane ležet na dílku.
 */
export type WeaponId = "mec" | "kladivo";
export type SpellId = "jiskra" | "prsty";
export type AmuletId = "hojnost" | "slava" | "spech" | "stit" | "obr";
export type ItemId = WeaponId | SpellId | AmuletId;

export type ItemKind = "weapon" | "spell" | "amulet";
export type ItemDef = { id: ItemId; kind: ItemKind; name: string; icon: string; bonus: number; text: string };

export const ITEMS: Record<ItemId, ItemDef> = {
  mec: { id: "mec", kind: "weapon", name: "Rezavý meč", icon: "🗡", bonus: 1, text: "+1 k útoku v každé bitvě." },
  kladivo: { id: "kladivo", kind: "weapon", name: "Válečné kladivo", icon: "🔨", bonus: 2, text: "+2 k útoku v každé bitvě." },
  jiskra: { id: "jiskra", kind: "spell", name: "Ohnivá jiskra", icon: "🔥", bonus: 1, text: "Po hodu +1 k útoku. Jednorázové." },
  prsty: { id: "prsty", kind: "spell", name: "Lepkavé prsty", icon: "🖐", bonus: 0, text: "Kdykoli ve svém tahu (bez akce) seber jinému hrdinovi 2 suroviny. Jednorázové." },
  hojnost: { id: "hojnost", kind: "amulet", name: "Amulet hojnosti", icon: "🌾", bonus: 0, text: "Sběr surovin dá o 1 surovinu víc." },
  slava: { id: "slava", kind: "amulet", name: "Amulet slávy", icon: "👑", bonus: 0, text: "+2 sláva." },
  spech: { id: "spech", kind: "amulet", name: "Amulet spěchu", icon: "⏳", bonus: 0, text: "+1 akce v každém tahu." },
  stit: { id: "stit", kind: "amulet", name: "Amulet štítu", icon: "🛡", bonus: 0, text: "V bitvě ignoruješ 2 lebky." },
  obr: { id: "obr", kind: "amulet", name: "Amulet obra", icon: "🗿", bonus: 0, text: "Kamenný obr bojuje s tebou (kostka navíc)." },
};

export const ITEM_IDS = Object.keys(ITEMS) as ItemId[];
export const AMULET_IDS: readonly AmuletId[] = ["hojnost", "slava", "spech", "stit", "obr"];
export const isWeapon = (i: ItemId): i is WeaponId => ITEMS[i].kind === "weapon";
export const isSpell = (i: ItemId): i is SpellId => ITEMS[i].kind === "spell";
export const isAmulet = (i: ItemId): i is AmuletId => ITEMS[i].kind === "amulet";
