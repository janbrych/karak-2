/** Hrdinové (pravidla 4.0, kap. 5). Každý má 5 životů a jednu schopnost. */
export type HeroId = "mirra" | "borek" | "vesna" | "kamenec" | "zar" | "sedka";

export type HeroDef = { id: HeroId; name: string; title: string; ability: string; abilityText: string };

export const HEROES: Record<HeroId, HeroDef> = {
  mirra: { id: "mirra", name: "Mirra", title: "bylinkářka", ability: "Bylinky",
    abilityText: "Akce Léčení jí vrátí všechny životy." },
  borek: { id: "borek", name: "Borek", title: "mechový rytíř", ability: "Mechová zbroj",
    abilityText: "V každé bitvě se mu nepočítá 1 lebka na kostce hrdiny." },
  vesna: { id: "vesna", name: "Vesna", title: "lovkyně", ability: "Velitelka",
    abilityText: "Jednou za bitvu smí po hodu přehodit všechny kostky oddílů." },
  kamenec: { id: "kamenec", name: "Kamenec", title: "horník", ability: "Horník",
    abilityText: "Sběr surovin mu dá o 1 surovinu víc." },
  zar: { id: "zar", name: "Žár", title: "plamenný mnich", ability: "Plamen",
    abilityText: "Začíná se 2 Ohnivými jiskrami a každá jiskra mu dá +2 místo +1." },
  sedka: { id: "sedka", name: "Šedka", title: "běžkyně", ability: "Rychlé nohy",
    abilityText: "Před každou akcí se smí pohnout o 2 dílky místo 1." },
};

export const HERO_IDS = Object.keys(HEROES) as HeroId[];
export const HERO_HP = 5;
