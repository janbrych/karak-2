/** Kam se má kamera dívat (krok 5.2): souboj → pokládaná dlaždice → hráč na tahu → Brána. */
import { START_KEY, type HexKey, type PublicGame } from "@game/shared";

export function focusKey(g: PublicGame): HexKey {
  const pending = g.turn?.pending;
  if (pending?.kind === "combat") return pending.target;
  if (pending && (pending.kind === "rotateTile" || pending.kind === "chooseTile")) return pending.pos;
  if (g.turn) return g.players[g.turn.player].pos;
  return START_KEY;
}
