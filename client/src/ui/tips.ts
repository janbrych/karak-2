/** Tip pro hráče podle situace – čistá funkce, testuje se bez prohlížeče. */
import type { Action, PublicGame } from "@game/shared";

export function tipFor(g: PublicGame, me: string, legal: readonly Action[]): string | null {
  if (g.phase !== "playing" || !g.turn) return null;
  const p = g.players[me];
  if (!p) return null;
  const pend = g.turn.pending;
  if (g.turn.player !== me) return null;
  if (pend?.kind === "rotateTile") return "Otoč nový dílek ⟲ ⟳ (musí mít volnou hranu k tobě) a polož ho – hned vylezou příšery a bojuje se.";
  if (pend?.kind === "combat" && pend.stage === "before") return "Bitva! Vyber oddíly, které hodí s tebou. Meče ⚔ se sčítají – aspoň tolik jako síla = výhra. Lebka na oddílu = oddíl padne.";
  if (pend?.kind === "combat" && pend.stage === "rolling") return "Házej kostkami jednou po druhé (klik na 🎲 nebo Enter). Nahoře vidíš, kolik mečů ještě chybí.";
  if (pend?.kind === "combat") return "Kostky padly. Můžeš přidat jiskru nebo vyhodnotit bitvu.";
  if (p.hp <= 2 && legal.some((a) => a.type === "cure")) return "Jsi v Bráně – zotav se, vrátí ti všechny životy.";
  if (p.hp <= 2 && legal.some((a) => a.type === "heal")) return "Máš málo životů – léčení stojí akci.";
  if (legal.some((a) => a.type === "train")) return "Jsi ve svém městě – najmi oddíly (1 surovina za kostku). Kolik jich uneseš, určuje sláva ★.";
  if (legal.some((a) => a.type === "build") && p.built.length === 0) return "Máš suroviny na stavbu – Kasárna ti dovolí najímat houbové skřety.";
  if (!p.city && legal.some((a) => a.type === "city")) return "Za 2 🪵 tu můžeš založit město – v něm stavíš a najímáš oddíly.";
  if (legal.some((a) => a.type === "gather")) return "Stojíš na louce / v lese / ve skalách – Sběr ti dá suroviny podle ikonek dílku.";
  if (legal.some((a) => a.type === "pickUp")) return "Na zemi něco leží – seber to dole na kartě hrdiny.";
  if (legal.some((a) => a.type === "explore")) return "Modré pole 🧭 = průzkum: vytáhne se dílek a vylezou příšery. Nad každou skupinou vidíš sílu ⚔ a kořist.";
  if (legal.some((a) => a.type === "move")) return "Zelená pole = kam dojdeš, červená ⚔ = útok na příšery. Před každou akcí smíš 1 krok.";
  if (legal.length === 1 && legal[0].type === "endTurn") return "Už nemůžeš nic dalšího – ukonči tah (klávesa E).";
  return null;
}
