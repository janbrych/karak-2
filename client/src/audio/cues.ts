/** Které zvuky zahrát k dávce událostí ze serveru (krok 5.11) – čistá funkce, testuje se bez prohlížeče. */
import type { GameEvent } from "@game/shared";
import type { Sfx } from "./sound.ts";

/** Výsledek souboje zazní, až dopadnou kostky (stejně jako panel výsledku, COMBAT_REVEAL_DELAY). */
export const RESULT_DELAY = 1.9;

export function soundsFor(events: readonly GameEvent[], me: string): [Sfx, number][] {
  const out = new Map<Sfx, number>(); // každý zvuk max. jednou za dávku
  const add = (s: Sfx, delay = 0) => { if (!out.has(s)) out.set(s, delay); };
  const combat = events.some((e) => e.type === "combat");
  const after = combat ? RESULT_DELAY : 0; // následky souboje až po hodu
  for (const e of events) {
    switch (e.type) {
      case "move": add("step"); break;
      case "explore": add("reveal"); break;
      case "monsterAppears": add("monster", 0.5); break;
      case "combat": add("dice"); add(e.result === "win" ? "win" : e.result === "draw" ? "draw" : "loss", RESULT_DELAY); break;
      case "damage": add("hit", after + 0.1); break;
      case "queenHit": add("hit", after); break;
      case "heal": add("spell"); break;
      case "poison": case "curse": add("spore", after + 0.3); break;
      case "fall": add("fall", after + 0.4); break;
      case "item": add(e.action === "use" ? "spell" : e.action === "drop" ? "click" : "pickup", after); break;
      case "chest": add("chest"); break;
      case "burn": add("burn"); break;
      case "sporeRoll": add("spore"); break;
      case "turnStart": if (e.player === me) add("turn", 0.3); break;
      case "gameOver": add(e.result.kind === "win" ? "victory" : "defeat", after + 0.6); break;
      case "infect": break;
    }
  }
  return [...out];
}
