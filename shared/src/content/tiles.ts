/**
 * Dílky krajiny (pravidla 4.0, kap. 3).
 *
 * Každý dílek má terén, který dává suroviny (louka = houby, les = dřevo, skály = kámen),
 * a hrany – většina je volná, některé hrany jsou rokle (tudy se nechodí).
 * Dílky I. stupně skrývají 1 skupinu příšer, dílky II. stupně 2 skupiny (síly se sčítají).
 * Balíček: nahoře zamíchané dílky I. stupně, pod nimi II. stupeň s Královniným doupětem.
 */
import { maskOf, type EdgeMask } from "../hex.ts";
import type { ResId } from "./city.ts";

export type TileDefId =
  | "brana"
  | "louka" | "les" | "skaly" | "louka_les" | "louka_skaly" | "les_skaly"
  | "velka_louka" | "hvozd" | "lom" | "hvozd_louka" | "lom_louka" | "lom_hvozd"
  | "srdce";

export type TileTier = 0 | 1 | 2;

export type TileDef = {
  id: TileDefId;
  name: string;
  tier: TileTier;
  /** Suroviny za akci Sběr. */
  res: Partial<Record<ResId, number>>;
  count: number;
  /** Vzory hran (bit = volná hrana). i-tý dílek typu dostane vzor i % patterns.length. */
  patterns: readonly EdgeMask[];
};

const P = maskOf;
/** Všechny hrany volné. */
const OPEN = P([0, 1, 2, 3, 4, 5]);
/** Jedna rokle. */
const R1 = P([0, 1, 2, 3, 4]);
/** Dvě rokle naproti sobě / vedle sebe. */
const R2a = P([0, 1, 3, 4]);
const R2b = P([0, 1, 2, 3]);
/** Tři rokle – úzký průchod. */
const R3 = P([0, 2, 4]);

export const TILES: Record<TileDefId, TileDef> = {
  brana: { id: "brana", name: "Stará brána", tier: 0, res: {}, count: 1, patterns: [OPEN] },

  louka: { id: "louka", name: "Houbová louka", tier: 1, res: { houby: 1 }, count: 3, patterns: [OPEN, R1, R2a] },
  les: { id: "les", name: "Les", tier: 1, res: { drevo: 1 }, count: 3, patterns: [R1, OPEN, R2b] },
  skaly: { id: "skaly", name: "Skaliska", tier: 1, res: { kamen: 1 }, count: 3, patterns: [R2a, R1, R3] },
  louka_les: { id: "louka_les", name: "Louka u lesa", tier: 1, res: { houby: 1, drevo: 1 }, count: 3, patterns: [OPEN, R1, R2b] },
  louka_skaly: { id: "louka_skaly", name: "Louka pod skálou", tier: 1, res: { houby: 1, kamen: 1 }, count: 3, patterns: [R1, OPEN, R2a] },
  les_skaly: { id: "les_skaly", name: "Skalnatý les", tier: 1, res: { drevo: 1, kamen: 1 }, count: 3, patterns: [R1, R2b, OPEN] },

  velka_louka: { id: "velka_louka", name: "Velká houbová louka", tier: 2, res: { houby: 3 }, count: 2, patterns: [R1, OPEN] },
  hvozd: { id: "hvozd", name: "Hustý hvozd", tier: 2, res: { drevo: 3 }, count: 2, patterns: [R2a, R1] },
  lom: { id: "lom", name: "Kamenný lom", tier: 2, res: { kamen: 3 }, count: 2, patterns: [R2b, R3] },
  hvozd_louka: { id: "hvozd_louka", name: "Mýtina v hvozdu", tier: 2, res: { houby: 1, drevo: 1 }, count: 1, patterns: [R1] },
  lom_louka: { id: "lom_louka", name: "Louka u lomu", tier: 2, res: { houby: 1, kamen: 1 }, count: 1, patterns: [R2a] },
  lom_hvozd: { id: "lom_hvozd", name: "Hvozd nad lomem", tier: 2, res: { drevo: 1, kamen: 1 }, count: 1, patterns: [OPEN] },

  srdce: { id: "srdce", name: "Královnino doupě", tier: 2, res: {}, count: 1, patterns: [R1] },
};

export const TILE_IDS = Object.keys(TILES) as TileDefId[];

/** Jedna karta dílku v balíčku (typ + vzor hran). */
export type TileCard = { def: TileDefId; pattern: EdgeMask };

/** Všechny karty daného stupně (bez Brány). */
export function tierCards(tier: 1 | 2): TileCard[] {
  const out: TileCard[] = [];
  for (const def of Object.values(TILES)) {
    if (def.tier !== tier) continue;
    for (let i = 0; i < def.count; i++) out.push({ def: def.id, pattern: def.patterns[i % def.patterns.length] });
  }
  return out;
}

/** Kolik skupin příšer se objeví na novém dílku (doupě má královnu). */
export const armiesOnTile = (def: TileDefId): number => (def === "srdce" || def === "brana" ? 0 : TILES[def].tier);

/** Dá se tu sbírat? */
export const hasResources = (def: TileDefId): boolean => Object.keys(TILES[def].res).length > 0;
