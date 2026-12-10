/**
 * Veřejný pohled na stav hry a přenos po síti.
 *
 * Server drží úplný `GameState`, klientům posílá jen to, co smí vidět všichni: bez pořadí
 * balíčku, sáčku příšer a stavu generátoru náhody. Z balíčku jen počty dílků I. a II. stupně.
 * Po síti jde celý veřejný stav jako jeden JSON text (malá hra, jednoduché a spolehlivé).
 */
import { TILES } from "./content/tiles.ts";
import type { GameState } from "./types.ts";

export type PublicGame = Omit<GameState, "deck" | "bag" | "rng"> & {
  deck1: number;
  deck2: number;
  bagLeft: number;
};

export function publicView(g: GameState): PublicGame {
  const { deck, bag, rng: _rng, ...rest } = g;
  return structuredClone({
    ...rest,
    deck1: deck.filter((c) => TILES[c.def].tier === 1).length,
    deck2: deck.filter((c) => TILES[c.def].tier === 2).length,
    bagLeft: bag.length,
  });
}

export type WireGame = { json: string };
export const toWire = (g: GameState): WireGame => ({ json: JSON.stringify(publicView(g)) });
export const fromWire = (w: WireGame): PublicGame => JSON.parse(w.json) as PublicGame;
