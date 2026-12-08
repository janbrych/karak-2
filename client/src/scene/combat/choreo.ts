/**
 * Choreografie souboje (vylepšení grafiky) – čisté funkce času, testují se v `choreo.test.ts`.
 *
 * Časová osa od chvíle, kdy přijde událost souboje (t = 0):
 *   0 … 1,35 s   kostky se kutálí, příšera se nafukuje, aréna kolem dlaždice pulzuje
 *   R − 0,28 s   hrdina se napřáhne (malý krok zpět) a vyrazí k příšeře
 *   R = 1,9 s    ZÁSAH – záblesk, jiskry, otřes kamery; ukáže se výsledek
 *   výhra        příšera odletí dozadu a rozpadne se, hrdina se vrátí a radostně poskočí
 *   remíza       oba se odrazí od sebe
 *   prohra       příšera vrátí úder (R + 0,3), hrdina odletí dozadu
 *   R + 1,4 s    konec – hrdina teprve teď ustoupí na pole, odkud přišel (podle stavu ze serveru)
 *
 * Pozice jsou v „ose souboje“: z > 0 = směrem k soupeři, y nahoru, tilt = náklon (rad, + dopředu).
 */
/** Za kolik s po hodu dopadnou kostky a ukáže se výsledek souboje (krok 5.9). */
export const COMBAT_REVEAL_DELAY = 1.9;

export type Result = "win" | "draw" | "loss";
export type Pose = { z: number; y: number; tilt: number };

/** Od začátku výpadu do zásahu (s). */
export const IMPACT_AT = 0.28;
/** Kdy po příchodu události začne výpad hrdiny (s). */
export const STRIKE_START = COMBAT_REVEAL_DELAY - IMPACT_AT;
/** Protiúder příšery při prohře – za kolik s po zásahu. */
export const COUNTER_AFTER = 0.3;
/** Délka výpadu od jeho začátku (pak hrdina dělá zase to, co velí stav). */
export const STRIKE_TIME = 1.45;

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const easeOut = (x: number) => 1 - (1 - x) ** 3;
const easeInOut = (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);
const seg = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/**
 * Hrdina: t = čas od začátku výpadu, reach = jak daleko vyrazí (m). Na dálku (střelba, Foukačka)
 * se nevrhá – jen natáhne a ucukne zpětným rázem.
 */
export function heroPose(t: number, result: Result, reach: number, ranged = false): Pose {
  if (t <= 0 || t >= STRIKE_TIME) return { z: 0, y: 0, tilt: 0 };
  if (ranged) {
    if (t < 0.18) return { z: -0.12 * easeOut(seg(t, 0, 0.18)), y: 0, tilt: -0.12 * seg(t, 0, 0.18) };
    if (t < 0.3) return { z: lerp(-0.12, -0.3, easeOut(seg(t, 0.18, 0.3))), y: 0, tilt: -0.2 };
    return { z: lerp(-0.3, 0, easeInOut(seg(t, 0.3, 0.9))), y: 0, tilt: lerp(-0.2, 0, seg(t, 0.3, 0.9)) };
  }
  // napřažení a výpad
  if (t < 0.12) { const k = easeOut(seg(t, 0, 0.12)); return { z: -0.18 * k, y: 0.04 * k, tilt: -0.18 * k }; }
  if (t < IMPACT_AT) { const k = easeOut(seg(t, 0.12, IMPACT_AT)); return { z: lerp(-0.18, reach, k), y: 0.12 * Math.sin(Math.PI * k), tilt: lerp(-0.18, 0.32, k) }; }
  const hit = IMPACT_AT;
  if (result === "loss") {
    const back = hit + COUNTER_AFTER; // protiúder příšery
    if (t < back) return { z: reach, y: 0, tilt: lerp(0.32, 0.1, seg(t, hit, back)) };
    if (t < back + 0.35) { const k = seg(t, back, back + 0.35); return { z: lerp(reach, -0.55, easeOut(k)), y: 0.32 * Math.sin(Math.PI * k), tilt: lerp(0.1, -0.5, easeOut(k)) }; }
    const k = easeInOut(seg(t, back + 0.35, STRIKE_TIME - 0.05));
    return { z: lerp(-0.55, 0, k), y: 0, tilt: lerp(-0.5, 0, k) };
  }
  if (result === "draw") {
    if (t < hit + 0.25) { const k = easeOut(seg(t, hit, hit + 0.25)); return { z: lerp(reach, -0.3, k), y: 0.18 * Math.sin(Math.PI * k), tilt: lerp(0.32, -0.2, k) }; }
    const k = easeInOut(seg(t, hit + 0.25, hit + 0.75));
    return { z: lerp(-0.3, 0, k), y: 0, tilt: lerp(-0.2, 0, k) };
  }
  // výhra: chvíli drží, vrátí se, poskočí
  if (t < hit + 0.2) return { z: reach, y: 0, tilt: lerp(0.32, 0.15, seg(t, hit, hit + 0.2)) };
  if (t < hit + 0.65) { const k = easeInOut(seg(t, hit + 0.2, hit + 0.65)); return { z: lerp(reach, 0, k), y: 0, tilt: lerp(0.15, 0, k) }; }
  const k = seg(t, hit + 0.75, hit + 1.05);
  return { z: 0, y: 0.26 * Math.sin(Math.PI * k), tilt: -0.1 * Math.sin(Math.PI * k) };
}

/**
 * Příšera: t = čas od začátku výpadu hrdiny. Při výhře hrdiny odletí dozadu (pak se rozpadne),
 * při prohře se vrhne na hrdinu, při remíze se oba odrazí.
 */
export function monsterPose(t: number, result: Result): Pose {
  const hit = IMPACT_AT;
  if (t <= 0 || t >= STRIKE_TIME) return { z: 0, y: 0, tilt: 0 };
  // před zásahem se nahrbí (nadechne)
  if (t < hit) { const k = seg(t, 0, hit); return { z: -0.06 * k, y: 0, tilt: -0.12 * k }; }
  if (result === "win") {
    const k = easeOut(seg(t, hit, hit + 0.3));
    return { z: lerp(-0.06, -0.55, k), y: 0.25 * Math.sin(Math.PI * Math.min(1, k * 1.2)), tilt: lerp(-0.12, -0.6, k) };
  }
  if (result === "draw") {
    if (t < hit + 0.25) { const k = easeOut(seg(t, hit, hit + 0.25)); return { z: lerp(-0.06, -0.3, k), y: 0, tilt: lerp(-0.12, -0.25, k) }; }
    const k = easeInOut(seg(t, hit + 0.25, hit + 0.75));
    return { z: lerp(-0.3, 0, k), y: 0, tilt: lerp(-0.25, 0, k) };
  }
  // prohra hrdiny: protiúder
  const c = hit + COUNTER_AFTER;
  if (t < c - 0.1) return { z: -0.06, y: 0, tilt: -0.12 };
  if (t < c) { const k = easeOut(seg(t, c - 0.1, c)); return { z: lerp(-0.06, 0.55, k), y: 0.1 * k, tilt: lerp(-0.12, 0.4, k) }; }
  const k = easeInOut(seg(t, c + 0.1, c + 0.6));
  return { z: lerp(0.55, 0, k), y: lerp(0.1, 0, k), tilt: lerp(0.4, 0, k) };
}

/** Jak moc má kamera zatřást: vrchol hned po zásahu, za 0,35 s utichne. */
export function shakeAmount(sinceHit: number, strength = 1): number {
  if (sinceHit < 0 || sinceHit > 0.35) return 0;
  return strength * 0.16 * (1 - sinceHit / 0.35) ** 2;
}
