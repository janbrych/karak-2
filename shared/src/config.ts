/**
 * Čísla pravidel na jednom místě (docs/PRAVIDLA.md, verze 4.0).
 * Server i testy berou hodnoty odsud – při změně balancu se upravuje jen tento soubor.
 */
export const RULES = {
  minPlayers: 2,
  maxPlayers: 5,

  /** Akce na tah (před každou se smíš pohnout o 1 dílek). */
  actions: 2,
  /** Životy hrdiny. */
  hp: 5,
  /** Akce Léčení vrátí tolik životů. */
  heal: 2,
  /** Kolik životů se vrátí v tahu po bezvědomí. */
  wakeHp: 3,

  /** Sláva = nejsilnější poražená skupina (max). Určuje, kolik oddílů smíš mít. */
  fameMax: 10,
  fameBonus: 2,

  inventory: { weapons: 2, spells: 3 },

  queen: { base: 10, guards: { 2: 5, 3: 5, 4: 4, 5: 3 } as Record<number, number>, extraDamage: 1 },

  /** Pojistka: po tolika kolech hra skončí a vyhrává nejvíc bodů. */
  maxRounds: 40,
} as const;
