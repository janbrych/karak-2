export type HeroId = "mirra" | "borek" | "vesna" | "kamenec" | "zar" | "sedka";

export type HeroDef = {
  id: HeroId;
  name: string;
  title: string;
  hp: number;
  strength: number;
  ability: string;
  abilityText: string;
  /** Kouzla, se kterými hrdina začíná. */
  startSpells: readonly string[];
};

export const HEROES: Record<HeroId, HeroDef> = {
  mirra: {
    id: "mirra", name: "Mirra", title: "bylinkářka", hp: 6, strength: 0,
    ability: "Odvar",
    abilityText: "Odpočinek léčí o 1 život víc. Za 1 AB vyléčí 1 život jinému hrdinovi na své dlaždici.",
    startSpells: ["pyl"],
  },
  borek: {
    id: "borek", name: "Borek", title: "mechový rytíř", hp: 7, strength: 0,
    ability: "Mechová zbroj",
    abilityText: "Na zamořené dlaždici nedostává jed na konci tahu.",
    startSpells: [],
  },
  vesna: {
    id: "vesna", name: "Vesna", title: "sporová lovkyně", hp: 5, strength: 0,
    ability: "Foukačka",
    abilityText: "Za 1 AB bojuje s příšerou na sousední dlaždici. Když prohraje, nezraní se. Ukončí tah.",
    startSpells: [],
  },
  kamenec: {
    id: "kamenec", name: "Kamenec", title: "chrámový strážník", hp: 7, strength: 0,
    ability: "Znalost chrámu",
    abilityText: "Vidí 2 vrchní karty každé kupky. Při průzkumu táhne obě z vybrané kupky, jednu položí a druhou vrátí pod kupku (Srdce chrámu vrátit nesmí).",
    startSpells: [],
  },
  zar: {
    id: "zar", name: "Žár", title: "plamenný mnich", hp: 6, strength: 0,
    ability: "Plamenná dlaň",
    abilityText: "Spálit spory stojí 1 AB a může pálit i na sousední dlaždici.",
    startSpells: [],
  },
  sedka: {
    id: "sedka", name: "Šedka", title: "lupička", hp: 5, strength: 0,
    ability: "Stín",
    abilityText: "Projde dlaždicí s příšerou bez souboje (nesmí na ní skončit). Truhlu otevře bez klíče, když hodí 6 (1 pokus za tah, 1 AB).",
    startSpells: [],
  },
};

export const HERO_IDS = Object.keys(HEROES) as HeroId[];
