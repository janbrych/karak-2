/**
 * Kořist z příšer (pravidla 6.3): poražená příšera nechá žeton kořisti – vylosuje se ze sáčku.
 * Silné příšery (síla 8 a víc) dají 2 žetony. Vlastní obsah, inspirace deskovkami s losováním odměn.
 */
export type LootId = "houby" | "krystaly" | "stava" | "klic" | "poklad" | "trofej";

export type LootDef = { id: LootId; name: string; icon: string; count: number; text: string };

export const LOOT: Record<LootId, LootDef> = {
  houby: { id: "houby", name: "Houby", icon: "🍄", count: 8, text: "+1 houba na stavby a družinu" },
  krystaly: { id: "krystaly", name: "Krystaly", icon: "💎", count: 8, text: "+1 krystal na stavby a družinu" },
  stava: { id: "stava", name: "Léčivá šťáva", icon: "❤", count: 6, text: "vyléčí 2 životy (při plném zdraví +1 sláva)" },
  klic: { id: "klic", name: "Klíč", icon: "🗝", count: 4, text: "klíč k truhle (když už jeden máš, zůstane ležet)" },
  poklad: { id: "poklad", name: "Poklad", icon: "◆", count: 8, text: "vytáhneš poklad ze sáčku – zbraň, kouzlo nebo relikvii" },
  trofej: { id: "trofej", name: "Vzácná trofej", icon: "★", count: 4, text: "+2 slávy" },
};

export const LOOT_IDS = Object.keys(LOOT) as LootId[];

/** Kolik žetonů kořisti dá příšera dané síly. */
export const lootDraws = (strength: number): number => (strength >= 8 ? 2 : 1);
