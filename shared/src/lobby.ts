/**
 * Lobby: kód místnosti a přezdívky. Sdílí klient (kontrola formuláře) i server.
 */

/** Znaky kódu – bez 0/O, 1/I/L, aby se kód dal snadno nadiktovat. */
export const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const CODE_LENGTH = 4;
export const NAME_MAX = 20;

/** Náhodný kód místnosti, např. „K7QX“. `random` vrací číslo 0–1. */
export function makeRoomCode(random: () => number = Math.random): string {
  let code = "";
  for (let i = 0; i < CODE_LENGTH; i++) code += CODE_ALPHABET[Math.floor(random() * CODE_ALPHABET.length)];
  return code;
}

/** Uživatelův vstup → kód: velká písmena, bez mezer a pomlček, max. CODE_LENGTH znaků. */
export function normalizeRoomCode(raw: string): string {
  return raw.toUpperCase().replace(/[\s-]/g, "").slice(0, CODE_LENGTH);
}

export function isRoomCode(code: string): boolean {
  return code.length === CODE_LENGTH && [...code].every((c) => CODE_ALPHABET.includes(c));
}

/** Přezdívka: bez řídicích znaků, oříznutá, max. NAME_MAX znaků. Prázdná → "". */
export function cleanName(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw.replace(/[\u0000-\u001f\u007f]/g, "").replace(/\s+/g, " ").trim().slice(0, NAME_MAX).trim();
}

/** Když přezdívku už někdo v místnosti má, přidá číslo: „Jan“ → „Jan 2“. */
export function uniqueName(name: string, taken: Iterable<string>): string {
  const used = new Set([...taken].map((n) => n.toLowerCase()));
  if (!used.has(name.toLowerCase())) return name;
  for (let i = 2; ; i++) {
    const suffix = ` ${i}`;
    const candidate = name.slice(0, NAME_MAX - suffix.length) + suffix;
    if (!used.has(candidate.toLowerCase())) return candidate;
  }
}
