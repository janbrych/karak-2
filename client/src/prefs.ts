/**
 * Nastavení přístupnosti (vylepšení 10), pamatuje se v localStorage.
 *
 * „Méně animací“: kamera se nepřibližuje k souboji, netočí se sama (menu, konec hry), nepluje
 * – přeskočí rovnou na místo; cíle na desce nepulzují. Výchozí hodnota podle systému (prefers-reduced-motion).
 */
import { useEffect, useState } from "react";

const KEY = "sezeru.nastaveni";
export type UiPrefs = { calm: boolean };

function systemCalm(): boolean {
  return typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function load(): UiPrefs {
  try { return { calm: systemCalm(), ...JSON.parse(localStorage.getItem(KEY) ?? "{}") }; }
  catch { return { calm: systemCalm() }; }
}

let prefs: UiPrefs = typeof localStorage === "undefined" ? { calm: false } : load();
const listeners = new Set<() => void>();

export const uiPrefs = () => prefs;

export function setUiPrefs(p: Partial<UiPrefs>) {
  prefs = { ...prefs, ...p };
  localStorage.setItem(KEY, JSON.stringify(prefs));
  listeners.forEach((fn) => fn());
}

/** React hook: aktuální nastavení, překreslí se při změně. */
export function useUiPrefs(): UiPrefs {
  const [p, setP] = useState(prefs);
  useEffect(() => {
    const fn = () => setP(prefs);
    listeners.add(fn);
    return () => { listeners.delete(fn); };
  }, []);
  return p;
}
