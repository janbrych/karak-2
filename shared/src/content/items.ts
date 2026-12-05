export type WeaponId = "srp" | "palcat" | "kopi" | "sekera";
export type SpellId = "jiskra" | "pyl" | "prehoz" | "skok" | "vitr";
export type RelicId = "amulet" | "krystal" | "lampa" | "koruna";
export type TreasureId = WeaponId | SpellId | RelicId;
/** Cokoli, co může ležet na dlaždici. */
export type ItemId = TreasureId | "key";

export type WeaponDef = { kind: "weapon"; id: WeaponId; name: string; bonus: number; queenBonus: number; count: number; text: string };
export type SpellDef = { kind: "spell"; id: SpellId; name: string; count: number; timing: "beforeRoll" | "afterRoll" | "anytime"; text: string };
export type RelicDef = { kind: "relic"; id: RelicId; name: string; fame: number; count: number };
export type TreasureDef = WeaponDef | SpellDef | RelicDef;

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  srp: { kind: "weapon", id: "srp", name: "Bylinkářský srp", bonus: 1, queenBonus: 1, count: 4, text: "–" },
  palcat: { kind: "weapon", id: "palcat", name: "Kamenný palcát", bonus: 2, queenBonus: 2, count: 3, text: "–" },
  kopi: { kind: "weapon", id: "kopi", name: "Kopí strážců", bonus: 2, queenBonus: 4, count: 2, text: "Proti královně +4." },
  sekera: { kind: "weapon", id: "sekera", name: "Plamenná sekera", bonus: 3, queenBonus: 3, count: 2,
    text: "Po vyhraném souboji zdarma vyčistí spory na tvé dlaždici." },
};

export const SPELLS: Record<SpellId, SpellDef> = {
  jiskra: { kind: "spell", id: "jiskra", name: "Ohnivá jiskra", count: 3, timing: "beforeRoll", text: "+3 k jednomu hodu v souboji." },
  pyl: { kind: "spell", id: "pyl", name: "Léčivý pyl", count: 3, timing: "anytime", text: "Vyléčí 3 životy, odstraní všechen jed a kletbu." },
  prehoz: { kind: "spell", id: "prehoz", name: "Přehoz osudu", count: 2, timing: "afterRoll", text: "Po hodu v souboji hoď znovu, platí nový hod." },
  skok: { kind: "spell", id: "skok", name: "Kořenový skok", count: 2, timing: "anytime", text: "Přesun na libovolnou objevenou svatyni." },
  vitr: { kind: "spell", id: "vitr", name: "Čistý vítr", count: 2, timing: "anytime", text: "Vyčistí tvou a sousední dlaždice, Sporoměr −1." },
};

export const RELICS: Record<RelicId, RelicDef> = {
  amulet: { kind: "relic", id: "amulet", name: "Amulet strážců", fame: 2, count: 3 },
  krystal: { kind: "relic", id: "krystal", name: "Srdeční krystal", fame: 3, count: 2 },
  lampa: { kind: "relic", id: "lampa", name: "Svatá lampa", fame: 3, count: 2 },
  koruna: { kind: "relic", id: "koruna", name: "Koruna prvního opata", fame: 5, count: 1 },
};

export const TREASURES: Record<TreasureId, TreasureDef> = { ...WEAPONS, ...SPELLS, ...RELICS };

export function treasureDef(id: TreasureId): TreasureDef {
  return TREASURES[id];
}

export const SPELL_JISKRA_BONUS = 3;
export const SPELL_PYL_HEAL = 3;
