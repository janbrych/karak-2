/**
 * Generátor náhody.
 *
 * - Testy a simulace: deterministický mulberry32 ze `seed` – stejný seed = stejné hody,
 *   chyby jdou zopakovat.
 * - Server ve skutečné hře (`secure: true`): kryptograficky bezpečná náhoda
 *   (`crypto.getRandomValues`). 32bitový seed by šlo z pár viděných hodů zpětně dopočítat
 *   hrubou silou a předpovídat další hody a dlaždice – bezpečná náhoda to znemožní (krok 3.6).
 *
 * Klient náhodu nikdy nedostane ani neovlivní: hází a míchá jen server.
 */
export type RngState = { seed: number; secure?: boolean };

const buf = new Uint32Array(1);

/** Další číslo v rozsahu [0, 1). Posune stav. */
export function next(rng: RngState): number {
  if (rng.secure) {
    globalThis.crypto.getRandomValues(buf);
    return buf[0] / 4294967296;
  }
  let t = (rng.seed = (rng.seed + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Celé číslo z [min, max] včetně. */
export function int(rng: RngState, min: number, max: number): number {
  return min + Math.floor(next(rng) * (max - min + 1));
}

/** Hod jednou šestistěnnou kostkou. */
export function d6(rng: RngState): number {
  return int(rng, 1, 6);
}

export function pick<T>(rng: RngState, items: readonly T[]): T {
  return items[int(rng, 0, items.length - 1)];
}

/** Zamíchá pole na místě (Fisher–Yates) a vrátí ho. */
export function shuffle<T>(rng: RngState, items: T[]): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = int(rng, 0, i);
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

export function createRng(seed: number, secure = false): RngState {
  return secure ? { seed: 0, secure: true } : { seed: seed | 0 };
}
