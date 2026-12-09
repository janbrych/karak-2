/**
 * Kontrola zpráv od klienta (krok 3.5).
 *
 * Klient může poslat cokoli (i ručně upravený), proto server nejdřív ověří, že zpráva
 * má tvar `Action` – správný typ akce, čísla v rozsahu, známé předměty. Teprve pak ji
 * předá pravidlům (`applyAction`), která rozhodnou, jestli je tah povolený.
 */
import { EDGES, type Edge, type HexKey } from "./hex.ts";
import { SPELLS, TREASURES, type ItemId, type SpellId } from "./content/items.ts";
import { PILE_IDS, type PileId } from "./content/tiles.ts";
import { BUILDING_IDS, UNIT_IDS, type BuildingId, type UnitId } from "./content/camp.ts";
import type { Action } from "./logic/actions.ts";

const KEY_RE = /^-?\d{1,3},-?\d{1,3}$/;
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isKey = (v: unknown): v is HexKey => typeof v === "string" && KEY_RE.test(v);
const isItem = (v: unknown): v is ItemId => typeof v === "string" && (v === "key" || Object.hasOwn(TREASURES, v));
const isSpell = (v: unknown): v is SpellId => typeof v === "string" && Object.hasOwn(SPELLS, v);
const isEdge = (v: unknown): v is Edge => typeof v === "number" && (EDGES as readonly number[]).includes(v);
const isId = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.length <= 64;
const optBool = (v: unknown) => v === undefined || typeof v === "boolean";
const items = (v: unknown): ItemId[] | null => (Array.isArray(v) && v.length <= 6 && v.every(isItem) ? [...v] : null);

/** Zpráva od klienta → platná `Action` (nová, bez nadbytečných polí), nebo null. */
export function parseAction(raw: unknown): Action | null {
  if (!isObj(raw) || typeof raw.type !== "string") return null;
  const a = raw;
  switch (a.type) {
    case "move": return isKey(a.to) ? { type: "move", to: a.to } : null;
    case "drawPile": return typeof a.pile === "string" && (PILE_IDS as readonly string[]).includes(a.pile)
      ? { type: "drawPile", pile: a.pile as PileId } : null;
    case "chooseTile": return a.index === 0 || a.index === 1 ? { type: "chooseTile", index: a.index } : null;
    case "placeTile": return isKey(a.at) && Number.isInteger(a.rotation) && (a.rotation as number) >= 0 && (a.rotation as number) < 6
      ? { type: "placeTile", at: a.at, rotation: a.rotation as number } : null;
    case "combatRoll": return optBool(a.jiskra) ? { type: "combatRoll", ...(a.jiskra ? { jiskra: true } : {}) } : null;
    case "combatReroll": return typeof a.use === "boolean" ? { type: "combatReroll", use: a.use } : null;
    case "shoot": return isKey(a.target) ? { type: "shoot", target: a.target } : null;
    case "pickUp":
      if (!isItem(a.item) || (a.replace !== undefined && !isItem(a.replace))) return null;
      return { type: "pickUp", item: a.item, ...(a.replace !== undefined ? { replace: a.replace as ItemId } : {}) };
    case "drop": return isItem(a.item) ? { type: "drop", item: a.item } : null;
    case "openChest": return optBool(a.lockpick) ? { type: "openChest", ...(a.lockpick ? { lockpick: true } : {}) } : null;
    case "castSpell":
      if (!isSpell(a.spell) || (a.target !== undefined && !isKey(a.target))) return null;
      return { type: "castSpell", spell: a.spell, ...(a.target !== undefined ? { target: a.target as HexKey } : {}) };
    case "burn":
      if (a.target !== undefined && !isKey(a.target)) return null;
      return { type: "burn", ...(a.target !== undefined ? { target: a.target as HexKey } : {}) };
    case "mirraHeal": return isId(a.target) ? { type: "mirraHeal", target: a.target } : null;
    case "offerTrade": {
      const give = items(a.give);
      const take = items(a.take);
      return isId(a.to) && give && take ? { type: "offerTrade", to: a.to, give, take } : null;
    }
    case "respondTrade": return typeof a.accept === "boolean" ? { type: "respondTrade", accept: a.accept } : null;
    case "rest": return { type: "rest" };
    case "mine": return { type: "mine" };
    case "build": return typeof a.building === "string" && (BUILDING_IDS as readonly string[]).includes(a.building)
      ? { type: "build", building: a.building as BuildingId } : null;
    case "train": return typeof a.unit === "string" && (UNIT_IDS as readonly string[]).includes(a.unit)
      ? { type: "train", unit: a.unit as UnitId } : null;
    case "cancelTrade": return { type: "cancelTrade" };
    case "endTurn": return { type: "endTurn" };
    default: return null;
  }
}

// ------------------------------------------------------------------ reakce (vylepšení 6)
/** Rychlé reakce hráčů – jen pevná sada, žádný volný text (nedá se zneužít k nadávkám). */
export const EMOTES = ["👍", "😱", "😂", "🔥", "💀", "🍄"] as const;
export type Emote = (typeof EMOTES)[number];
/** Nejkratší rozestup reakcí jednoho hráče (ms). */
export const EMOTE_COOLDOWN = 1500;
export const isEmote = (v: unknown): v is Emote => typeof v === "string" && (EMOTES as readonly string[]).includes(v);
