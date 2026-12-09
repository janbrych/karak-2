/** Tip pro hráče podle situace (vylepšení 4) – čistá funkce, testuje se bez prohlížeče. */
import { RULES, type Action, type PublicGame } from "@game/shared";

export function tipFor(g: PublicGame, me: string, legal: readonly Action[]): string | null {
  if (g.phase !== "playing" || !g.turn) return null;
  const p = g.players[me];
  if (!p) return null;
  const pend = g.turn.pending;
  if (g.turn.trade?.to === me) return "Někdo ti nabízí výměnu – přijmi nebo odmítni dole na kartě hrdiny.";
  if (g.turn.player !== me) {
    return g.spore >= RULES.sporeMax - 3 ? "Sporoměr je skoro plný – ve svém tahu pal spory, jinak prohrajete všichni!" : null;
  }
  if (pend?.kind === "rotateTile") return "Otoč novou dlaždici ⟲ ⟳ (musí mít průchod zpátky k tobě) a polož ji – hrdina vstoupí.";
  if (pend?.kind === "chooseTile") return "Kamenec vybírá ze dvou dlaždic – klikni na tu, kterou chceš položit.";
  if (pend?.kind === "combat") return "Souboj! Hoď 2 kostkami – přičte se síla, zbraně a družina. Aspoň tolik jako síla příšery = výhra a kořist.";
  if (g.spore >= RULES.sporeMax - 3 && legal.some((a) => a.type === "burn")) return "Sporoměr je vysoko – spal spory (♨), dostaneš i slávu.";
  if (p.hp <= 2 && legal.some((a) => a.type === "rest")) return "Máš málo životů – odpočiň si (na svatyni se vyléčíš víc).";
  if (legal.some((a) => a.type === "openChest")) return "Stojíš u truhly a máš klíč – otevři ji!";
  if (legal.some((a) => a.type === "train")) return "Stojíš ve svých Kasárnách – vycvič jednotku do družiny, pomůže ti v souboji.";
  if (legal.some((a) => a.type === "build") && p.built.length === 0) return "Máš suroviny – postav budovu (Tábor, Kovárna, Kasárna). Každá něco umí, najeď myší na tlačítko.";
  if (legal.some((a) => a.type === "mine")) return "Stojíš na háji / potoce – těž suroviny (1 AB). Za ně postavíš budovy a vycvičíš družinu.";
  if (legal.some((a) => a.type === "pickUp")) return "Na zemi něco leží – seber to dole na kartě hrdiny.";
  if (legal.some((a) => a.type === "explore")) return "Modré pole 🧭 = průzkum: vytáhne se náhodná dlaždice z balíčku a hned na ní číhá příšera. Útok ≥ síla = výhra.";
  if (legal.some((a) => a.type === "move")) return "Zelená pole = kam můžeš dojít. Každý krok stojí 1 akční bod.";
  if (legal.length === 1 && legal[0].type === "endTurn") return "Už nemůžeš nic dalšího – ukonči tah (klávesa E).";
  return null;
}
