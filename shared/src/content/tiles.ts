import { maskOf, type EdgeMask } from "../hex.ts";

export type TileDefId =
  | "brana" | "chodba" | "rozcesti" | "sin" | "doupe" | "pokladnice"
  | "straznice" | "svatyne" | "koren" | "zamoreny" | "srdce" | "haj" | "potok";

export type TileSymbol = "none" | "monster" | "chest" | "key" | "shrine" | "portal" | "infected" | "queen" | "start";

export type TileDef = {
  id: TileDefId;
  name: string;
  /** Počet v plné sadě (55 + Brána). */
  count: number;
  /** Vzory průchodů (neotočené). i-tá dlaždice daného typu dostane vzor i % patterns.length. */
  patterns: readonly EdgeMask[];
  symbol: TileSymbol;
  /** Nikdy se nezamoří. */
  safe: boolean;
  /** Smí se odebrat při zmenšování balíčku pro méně hráčů. */
  removable: boolean;
  /** Kolik kusů v balíčku zůstane vždycky (i když je typ odebratelný). */
  keepMin?: number;
};

const P = maskOf;

export const TILES: Record<TileDefId, TileDef> = {
  brana: { id: "brana", name: "Brána chrámu", count: 1, patterns: [P([0, 1, 2, 3, 4, 5])], symbol: "start", safe: true, removable: false },
  chodba: { id: "chodba", name: "Chodba", count: 8, patterns: [P([0, 3]), P([0, 2])], symbol: "none", safe: false, removable: true },
  rozcesti: { id: "rozcesti", name: "Rozcestí", count: 6, patterns: [P([0, 2, 4]), P([0, 1, 3])], symbol: "none", safe: false, removable: true },
  sin: { id: "sin", name: "Velká síň", count: 3, patterns: [P([0, 1, 3, 4]), P([0, 2, 3, 5])], symbol: "none", safe: false, removable: true },
  doupe: { id: "doupe", name: "Doupě", count: 14, patterns: [P([0, 3]), P([0, 2]), P([0, 2, 4])], symbol: "monster", safe: false, removable: true },
  pokladnice: { id: "pokladnice", name: "Pokladnice", count: 7, patterns: [P([0]), P([0, 3])], symbol: "chest", safe: false, removable: true },
  straznice: { id: "straznice", name: "Strážnice", count: 5, patterns: [P([0, 3]), P([0, 2])], symbol: "key", safe: false, removable: true },
  svatyne: { id: "svatyne", name: "Svatyně", count: 4, patterns: [P([0, 2, 4])], symbol: "shrine", safe: true, removable: false },
  koren: { id: "koren", name: "Kořenový průchod", count: 3, patterns: [P([0, 3])], symbol: "portal", safe: false, removable: false },
  zamoreny: { id: "zamoreny", name: "Zamořený sál", count: 4, patterns: [P([0, 2, 4]), P([0, 1, 3])], symbol: "infected", safe: false, removable: true },
  srdce: { id: "srdce", name: "Srdce chrámu", count: 1, patterns: [P([0])], symbol: "queen", safe: false, removable: false },
  // podzemní divočina – obří houby, kořeny, potoky (vzhled; suroviny pro stavění)
  haj: { id: "haj", name: "Houbový háj", count: 4, patterns: [P([0, 2, 4]), P([0, 3]), P([0, 1, 3])], symbol: "none", safe: false, removable: true, keepMin: 2 },
  potok: { id: "potok", name: "Podzemní potok", count: 4, patterns: [P([0, 3]), P([0, 2]), P([0, 1, 3, 4])], symbol: "none", safe: false, removable: true, keepMin: 2 },
};

/** Kupky, ze kterých se táhnou dlaždice – vrchní karta každé je vidět, hráč si vybere. */
export type PileId = "chodby" | "saly" | "jeskyne";
export const PILE_IDS: readonly PileId[] = ["chodby", "saly", "jeskyne"];
export const PILES: Record<PileId, { name: string; icon: string; hint: string; tiles: readonly TileDefId[] }> = {
  chodby: { name: "Chodby", icon: "🧭", hint: "chodby, rozcestí, síně, kořenové průchody", tiles: ["chodba", "rozcesti", "sin", "koren"] },
  saly: { name: "Sály", icon: "💀", hint: "doupata s příšerami, pokladnice, strážnice, zamořené sály – a Srdce chrámu", tiles: ["doupe", "pokladnice", "straznice", "zamoreny", "srdce"] },
  jeskyne: { name: "Jeskyně", icon: "🍄", hint: "houbové háje, podzemní potoky, svatyně", tiles: ["haj", "potok", "svatyne"] },
};

/** Do které kupky dlaždice patří. */
export function pileOf(def: TileDefId): PileId {
  return PILE_IDS.find((p) => PILES[p].tiles.includes(def)) ?? "chodby";
}

export const TILE_IDS = Object.keys(TILES) as TileDefId[];

/** Jedna konkrétní karta dlaždice v balíčku (typ + vzor průchodů). */
export type TileCard = { def: TileDefId; pattern: EdgeMask };

/** Plná sada karet dlaždic bez Brány a Srdce. */
export function fullTileCards(): TileCard[] {
  const out: TileCard[] = [];
  for (const def of Object.values(TILES)) {
    if (def.id === "brana" || def.id === "srdce") continue;
    for (let i = 0; i < def.count; i++) out.push({ def: def.id, pattern: def.patterns[i % def.patterns.length] });
  }
  return out;
}
