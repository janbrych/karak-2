/**
 * Kontrola zpráv od klienta (krok 3.5).
 *
 * Klient může poslat cokoli (i ručně upravený), proto server nejdřív ověří, že zpráva
 * má tvar `Action` – správný typ akce, čísla v rozsahu, známé předměty. Teprve pak ji
 * předá pravidlům (`applyAction`), která rozhodnou, jestli je tah povolený.
 */
import { EDGES, type Edge, type HexKey } from "./hex.ts";
import { ITEM_IDS, type ItemId } from "./content/items.ts";
import { BUILDING_IDS, UNIT_IDS, type BuildingId, type UnitId } from "./content/city.ts";
import type { Action } from "./logic/actions.ts";

const KEY_RE = /^-?\d{1,3},-?\d{1,3}$/;
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isKey = (v: unknown): v is HexKey => typeof v === "string" && KEY_RE.test(v);
const isItem = (v: unknown): v is ItemId => typeof v === "string" && (ITEM_IDS as readonly string[]).includes(v);
const isEdge = (v: unknown): v is Edge => typeof v === "number" && (EDGES as readonly number[]).includes(v);
const isId = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.length <= 64;
const isUnit = (v: unknown): v is UnitId => typeof v === "string" && (UNIT_IDS as readonly string[]).includes(v);
const isBuilding = (v: unknown): v is BuildingId => typeof v === "string" && (BUILDING_IDS as readonly string[]).includes(v);

/** Zpráva od klienta → platná `Action` (nová, bez nadbytečných polí), nebo null. */
export function parseAction(raw: unknown): Action | null {
  if (!isObj(raw) || typeof raw.type !== "string") return null;
  const a = raw;
  switch (a.type) {
    case "move": return isKey(a.to) ? { type: "move", to: a.to } : null;
    case "explore": return isEdge(a.edge) ? { type: "explore", edge: a.edge } : null;
    case "rotateTile": return Number.isInteger(a.rotation) && (a.rotation as number) >= 0 && (a.rotation as number) < 6
      ? { type: "rotateTile", rotation: a.rotation as number } : null;
    case "combatRoll":
      return Array.isArray(a.use) && a.use.length <= 12 && a.use.every((i) => Number.isInteger(i) && i >= 0 && i < 12)
        ? { type: "combatRoll", use: [...(a.use as number[])] } : null;
    case "combatThrow": return a.all === true ? { type: "combatThrow", all: true } : { type: "combatThrow" };
    case "combatSpell": case "combatReroll": case "combatFinish": case "heal": case "cure": case "gather": case "city": case "endTurn":
      return { type: a.type };
    case "build": return isBuilding(a.building) ? { type: "build", building: a.building } : null;
    case "train": return isUnit(a.unit) ? { type: "train", unit: a.unit } : null;
    case "dismiss": return isUnit(a.unit) ? { type: "dismiss", unit: a.unit } : null;
    case "pickUp":
      if (!isItem(a.item) || (a.replace !== undefined && !isItem(a.replace))) return null;
      return { type: "pickUp", item: a.item, ...(a.replace !== undefined ? { replace: a.replace as ItemId } : {}) };
    case "steal": return isId(a.target) ? { type: "steal", target: a.target } : null;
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
