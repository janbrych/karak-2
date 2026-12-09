import { RULES } from "../config.ts";
import { createRng } from "../rng.ts";
import type { GameState } from "../types.ts";
import { buildDeck, buildMonsterBag, buildTreasureBag, initialBoard } from "./board.ts";

/**
 * Nový stav hry s připravenou deskou, balíčkem a sáčky pro `playerCount` hráčů.
 * Hráči se doplní při startu hry (krok 2.10 / 3.3).
 */
export function createGameState(seed: number, playerCount: number): GameState {
  if (playerCount < RULES.minPlayers || playerCount > RULES.maxPlayers) {
    throw new Error(`Počet hráčů musí být ${RULES.minPlayers}–${RULES.maxPlayers}`);
  }
  const rng = createRng(seed);
  return {
    phase: "lobby",
    round: 0,
    order: [],
    players: {},
    board: initialBoard(),
    turn: null,
    queen: { hp: RULES.queen.hp, pos: null },
    spore: 0,
    deck: buildDeck(rng, playerCount),
    monsterBag: buildMonsterBag(rng),
    treasureBag: buildTreasureBag(rng),
    lootBag: [],
    rng,
    result: null,
    log: [],
  };
}
