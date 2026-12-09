/**
 * Čísla pravidel na jednom místě (docs/PRAVIDLA.md, ověřeno v docs/BALANC.md).
 * Server i testy berou hodnoty odsud – při změně balancu se upravuje jen tento soubor.
 */
export const RULES = {
  minPlayers: 2,
  maxPlayers: 5,

  /** Akční body na tah. */
  ab: 3,
  /** Akční body na tah ve hře 2 hráčů. */
  abTwoPlayers: 4,

  sporeMax: 12,
  /** Hod kostkou spor >= tohle = výtrysk, Sporoměr +1. */
  sporeBurstMin: 6,
  /** Za každých N zamořených dlaždic Sporoměr +1 na konci kola. */
  sporePerInfected: 5,

  maxPoison: 3,
  /** Na začátku tahu s jedem: hod k6 <= tohle = −1 život. */
  poisonDamageMax: 2,

  /** Ceny akcí v AB. */
  cost: {
    move: 1,
    explore: 1,
    portal: 1,
    openChest: 1,
    trade: 1,
    rest: 2,
    burn: 2,
    burnZar: 1,
    breakWall: 2,
    mirraHeal: 1,
    vesnaShot: 1,
    sedkaLockpick: 1,
    mine: 1,
    build: 1,
    train: 1,
  },

  /** Těžba, stavby a družina (pravidla 15). */
  camp: { stock: 4, maxUnits: 2, campHeal: 1, forgeBonus: 1 },

  rest: { heal: 1, healShrine: 2, mirraBonus: 1 },
  sedkaLockMin: 6,

  queen: { strength: 10, hp: 3, weakenPerHit: 1, hitFame: 2, lastFame: 5, lossDamage: 2, lossSpore: 1 },

  fame: { chest: 1, burn: 1 },

  inventory: { weapons: 2, spells: 2 },

  /** Počet dlaždic v balíčku (bez Brány, se Srdcem navíc) podle počtu hráčů. */
  deckByPlayers: { 2: 24, 3: 30, 4: 38, 5: 44 } as Record<number, number>,
} as const;
