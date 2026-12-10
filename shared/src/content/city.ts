/**
 * Suroviny, město, budovy a oddíly (pravidla 4.0, kap. 7 a 8).
 */
export type ResId = "houby" | "drevo" | "kamen";
export const RES_IDS: readonly ResId[] = ["houby", "drevo", "kamen"];

export const RESOURCES: Record<ResId, { id: ResId; name: string; icon: string }> = {
  houby: { id: "houby", name: "Houby", icon: "🍄" },
  drevo: { id: "drevo", name: "Dřevo", icon: "🪵" },
  kamen: { id: "kamen", name: "Kámen", icon: "🪨" },
};

export type Cost = Record<ResId, number>;
export const emptyRes = (): Cost => ({ houby: 0, drevo: 0, kamen: 0 });
export const cost = (c: Partial<Cost>): Cost => ({ ...emptyRes(), ...c });
export const resTotal = (c: Cost): number => c.houby + c.drevo + c.kamen;

export const costText = (c: Cost): string =>
  RES_IDS.filter((r) => c[r] > 0).map((r) => `${c[r]}${RESOURCES[r].icon}`).join(" ") || "zdarma";

/** Cena založení města. */
export const CITY_COST: Cost = cost({ drevo: 2 });

export type UnitId = "skret" | "strelec" | "mag" | "obr";
export const UNIT_IDS: readonly UnitId[] = ["skret", "strelec", "mag", "obr"];
export type BuildingId = "kasarna" | "strelnice" | "vez" | "staj" | "kruh" | "korouhve";
export const BUILDING_IDS: readonly BuildingId[] = ["kasarna", "strelnice", "vez", "staj", "kruh", "korouhve"];

export type BuildingDef = { id: BuildingId; name: string; icon: string; cost: Cost; text: string };

export const BUILDINGS: Record<BuildingId, BuildingDef> = {
  kasarna: { id: "kasarna", name: "Kasárna", icon: "🛡", cost: cost({ drevo: 1, kamen: 1 }), text: "Cvičíš houbové skřety (1 🍄 za kostku)." },
  strelnice: { id: "strelnice", name: "Střelnice", icon: "🏹", cost: cost({ houby: 1, drevo: 2 }), text: "Cvičíš šiškostřelce (1 🪵 za kostku)." },
  vez: { id: "vez", name: "Věž mágů", icon: "🔮", cost: cost({ drevo: 1, kamen: 2 }), text: "Cvičíš krystalové mágy (1 🪨 za kostku)." },
  staj: { id: "staj", name: "Slimáčí stáj", icon: "🐌", cost: cost({ houby: 2, drevo: 1, kamen: 1 }), text: "+1 akce v každém tahu." },
  kruh: { id: "kruh", name: "Houbový kruh", icon: "🌀", cost: cost({ drevo: 1, kamen: 3 }), text: "Z města skočíš na kterýkoli dílek a odkudkoli zpátky do města (1× za tah, místo kroku)." },
  korouhve: { id: "korouhve", name: "Korouhve slávy", icon: "🚩", cost: cost({ houby: 2, kamen: 2 }), text: "+2 sláva (= o 2 oddíly víc)." },
};

/** Stěna kostky: počet mečů a lebek. */
export type Face = { s: number; k: number };
const F = (s: number, k = 0): Face => ({ s, k });

export type UnitDef = { id: UnitId; name: string; icon: string; building: BuildingId | null; pay: ResId | null; stock: number; faces: readonly Face[]; text: string };

export const UNITS: Record<UnitId, UnitDef> = {
  skret: { id: "skret", name: "Houbový skřet", icon: "🍄", building: "kasarna", pay: "houby", stock: 10,
    faces: [F(0, 1), F(0), F(1), F(1), F(1), F(2)], text: "Nejslabší, ale vydrží – padne jen na 1 stěně ze 6." },
  strelec: { id: "strelec", name: "Šiškostřelec", icon: "🏹", building: "strelnice", pay: "drevo", stock: 10,
    faces: [F(0, 1), F(0, 1), F(1), F(1), F(2), F(2)], text: "Střední síla, padne na 2 stěnách ze 6." },
  mag: { id: "mag", name: "Krystalový mág", icon: "🔮", building: "vez", pay: "kamen", stock: 10,
    faces: [F(0, 1), F(0, 1), F(1), F(2), F(2), F(3)], text: "Nejsilnější, padne na 2 stěnách ze 6." },
  obr: { id: "obr", name: "Kamenný obr", icon: "🗿", building: null, pay: null, stock: 1,
    faces: [F(0, 1), F(2), F(2), F(2), F(3), F(3)], text: "Z Amuletu obra. Nepočítá se do limitu slávy." },
};

/** Kostka hrdiny: dvojitá lebka = −2 životy a bída s morem. */
export const HERO_FACES: readonly Face[] = [F(0, 2), F(0, 1), F(1), F(2), F(2), F(3)];
