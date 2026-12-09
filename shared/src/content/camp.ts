/**
 * Těžba, stavby a družina (pravidla 15, verze 2.1).
 *
 * Suroviny se těží na Houbovém háji (houby) a v Podzemním potoce (krystaly).
 * Za suroviny hrdina staví budovy na volných dlaždicích a v Kasárnách cvičí jednotky,
 * které mu pomáhají v souboji. Čísla balancu jsou tady a v `RULES.camp`.
 */
import type { TileDefId } from "./tiles.ts";

export type ResId = "houby" | "krystaly";
export const RES_IDS: readonly ResId[] = ["houby", "krystaly"];

export const RESOURCES: Record<ResId, { id: ResId; name: string; icon: string; from: TileDefId }> = {
  houby: { id: "houby", name: "Houby", icon: "🍄", from: "haj" },
  krystaly: { id: "krystaly", name: "Krystaly", icon: "💎", from: "potok" },
};

/** Cena v surovinách. */
export type Cost = Record<ResId, number>;

export type BuildingId = "tabor" | "kovarna" | "kasarna";
export const BUILDING_IDS: readonly BuildingId[] = ["tabor", "kovarna", "kasarna"];

export type BuildingDef = { id: BuildingId; name: string; icon: string; cost: Cost; text: string };

export const BUILDINGS: Record<BuildingId, BuildingDef> = {
  tabor: {
    id: "tabor", name: "Tábor", icon: "⛺", cost: { houby: 2, krystaly: 0 },
    text: "Po pádu se probereš tady místo u Svatyně. Konec tahu v Táboře = +1 ❤.",
  },
  kovarna: {
    id: "kovarna", name: "Kovárna", icon: "⚒", cost: { houby: 1, krystaly: 2 },
    text: "+1 k útoku v každém souboji.",
  },
  kasarna: {
    id: "kasarna", name: "Kasárna", icon: "🛡", cost: { houby: 2, krystaly: 2 },
    text: "Když v nich stojíš, cvičíš jednotky do družiny.",
  },
};

export type UnitId = "skret" | "golem";
export const UNIT_IDS: readonly UnitId[] = ["skret", "golem"];

export type UnitDef = { id: UnitId; name: string; icon: string; cost: Cost; strength: number; text: string };

export const UNITS: Record<UnitId, UnitDef> = {
  skret: {
    id: "skret", name: "Houbový skřet", icon: "🍄", cost: { houby: 2, krystaly: 0 }, strength: 1,
    text: "+1 k útoku. Když prohraješ souboj, jeden skřet padne.",
  },
  golem: {
    id: "golem", name: "Krystalový golem", icon: "💎", cost: { houby: 0, krystaly: 3 }, strength: 2,
    text: "+2 k útoku. Při prohraném souboji schytá zásah místo tebe a rozpadne se.",
  },
};

/** Na kterých dlaždicích se dá stavět (bez symbolu – ne Brána, Svatyně, Doupě, …). */
export const BUILD_TILES: readonly TileDefId[] = ["chodba", "rozcesti", "sin", "haj", "potok"];

export const emptyRes = (): Cost => ({ houby: 0, krystaly: 0 });

export const costText = (c: Cost): string =>
  RES_IDS.filter((r) => c[r] > 0).map((r) => `${c[r]}${RESOURCES[r].icon}`).join(" ") || "zdarma";
