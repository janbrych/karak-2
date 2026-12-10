/**
 * Zrcadlení stavu hry do Colyseus Schema.
 *
 * Veřejný stav hry (`publicView`) jde po síti jako jeden JSON text. Colyseus ho pošle,
 * jen když se změní (po akci). Hra je malá (desítky dílků), takže to stačí a je to spolehlivé.
 */
import { schema, t } from "@colyseus/schema";
import { toWire, type GameState } from "@game/shared";

export const GameSchema = schema({ json: t.string() }, "Game");
export type GameSchemaType = InstanceType<typeof GameSchema>;

export function syncGame(s: GameSchemaType, game: GameState): void {
  const { json } = toWire(game);
  if (s.json !== json) s.json = json;
}
