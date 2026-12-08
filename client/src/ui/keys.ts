/**
 * Klávesové zkratky ve hře (vylepšení 7): Mezerník = sledovat tah, H = celá deska,
 * E = konec tahu, R = odpočinek. Akce se pošle, jen když je mezi `legal` – server ji stejně zkontroluje.
 */
import type { Action } from "@game/shared";

export type KeyCommand = { kind: "follow" } | { kind: "overview" } | { kind: "action"; action: Action };

export function keyCommand(key: string, legal: readonly Action[]): KeyCommand | null {
  const k = key.toLowerCase();
  if (k === " ") return { kind: "follow" };
  if (k === "h") return { kind: "overview" };
  const type = k === "e" ? "endTurn" : k === "r" ? "rest" : null;
  const action = type && legal.find((a) => a.type === type);
  return action ? { kind: "action", action } : null;
}

/** Klávesa se nemá chytat, když hráč píše do políčka nebo drží Ctrl/Cmd (zkratky prohlížeče). */
export function ignoreKey(e: Pick<KeyboardEvent, "ctrlKey" | "metaKey" | "altKey" | "target">): boolean {
  const tag = (e.target as HTMLElement | null)?.tagName;
  return e.ctrlKey || e.metaKey || e.altKey || tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}
