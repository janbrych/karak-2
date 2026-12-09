/**
 * Kvalita grafiky (krok 5.12). Na mobilu a slabých zařízeních se vypne záře (bloom), stíny se zjednoduší,
 * sníží se rozlišení a počet částic. Ručně: `?efekty=0` (nízká) nebo `?efekty=1` (vysoká).
 * `?efekty=2` = **ultra** (desktopová appka): převzorkování, 8× MSAA, stínová mapa 4096, odlesky z prostředí.
 */
export type Quality = "ultra" | "high" | "low";

export function detectQuality(env: {
  param: string | null; coarsePointer: boolean; cores: number; width: number; memory?: number;
}): Quality {
  if (env.param === "0") return "low";
  if (env.param === "1") return "high";
  if (env.param === "2") return "ultra";
  const weak = env.cores <= 4 || (env.memory !== undefined && env.memory <= 4);
  if (env.coarsePointer && (env.width < 900 || weak)) return "low"; // telefon / slabý tablet
  if (env.cores <= 2) return "low";
  return "high";
}

export const QUALITY: Quality = typeof window === "undefined" ? "high" : detectQuality({
  param: new URLSearchParams(location.search).get("efekty"),
  coarsePointer: matchMedia("(pointer: coarse)").matches,
  cores: navigator.hardwareConcurrency ?? 4,
  width: Math.max(screen.width, screen.height) || innerWidth, // delší strana – telefon na šířku je pořád telefon
  memory: (navigator as unknown as { deviceMemory?: number }).deviceMemory,
});
export const LOW = QUALITY === "low";
export const ULTRA = QUALITY === "ultra";
/** Násobek počtu částic. */
export const PARTICLES = LOW ? 0.4 : 1;
