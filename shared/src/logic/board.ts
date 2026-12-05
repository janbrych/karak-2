/**
 * Generátor dlaždic a práce s deskou (krok 2.3).
 *
 * Čisté funkce nad `GameState` / `board`. Žádné vstupy od hráčů se tu nevalidují
 * (to dělají akce v krocích 2.4+), jen se tu počítá s mapou.
 */
import { RULES } from "../config.ts";
import {
  EDGES, ORIGIN, type Edge, type HexKey, hasEdge, hexKey, neighbor, opposite, parseKey,
  rotateMask, rotationsWithEdge, edgesOf,
} from "../hex.ts";
import { MONSTERS, type MonsterId } from "../content/monsters.ts";
import { TREASURES, type TreasureId } from "../content/items.ts";
import { TILES, fullTileCards, type TileCard } from "../content/tiles.ts";
import { int, shuffle, type RngState } from "../rng.ts";
import type { GameEvent, GameState, TileState } from "../types.ts";

export type Board = Record<HexKey, TileState>;

export const START_KEY: HexKey = hexKey(ORIGIN);
export const HEART_CARD: TileCard = { def: "srdce", pattern: TILES.srdce.patterns[0] };

// ---------------------------------------------------------------- příprava
/**
 * Balíček dlaždic pro daný počet hráčů (pravidla 3 a 10.4):
 * odeberou se náhodné odebratelné dlaždice, zamíchá se a Srdce chrámu
 * se vloží do spodní třetiny.
 */
export function buildDeck(rng: RngState, players: number): TileCard[] {
  const target = RULES.deckByPlayers[players];
  if (target === undefined) throw new Error(`Nepodporovaný počet hráčů: ${players}`);
  const deck = fullTileCards();
  while (deck.length > target) {
    const removable = deck.map((c, i) => (TILES[c.def].removable ? i : -1)).filter((i) => i >= 0);
    deck.splice(removable[int(rng, 0, removable.length - 1)], 1);
  }
  shuffle(rng, deck);
  const third = Math.max(1, Math.floor(deck.length / 3));
  // index vložení v rozsahu [len - third, len] → Srdce bude mezi posledními `third + 1` kartami
  deck.splice(deck.length - int(rng, 0, third), 0, HEART_CARD);
  return deck;
}

export function buildMonsterBag(rng: RngState): MonsterId[] {
  const bag: MonsterId[] = [];
  for (const m of Object.values(MONSTERS)) for (let i = 0; i < m.count; i++) bag.push(m.id);
  return shuffle(rng, bag);
}

export function buildTreasureBag(rng: RngState): TreasureId[] {
  const bag: TreasureId[] = [];
  for (const t of Object.values(TREASURES)) for (let i = 0; i < t.count; i++) bag.push(t.id);
  return shuffle(rng, bag);
}

/** Deska s Bránou chrámu uprostřed. */
export function initialBoard(): Board {
  return {
    [START_KEY]: {
      def: "brana", openings: TILES.brana.patterns[0], monster: null, chest: false,
      items: [], infected: false, order: 0,
    },
  };
}

// ---------------------------------------------------------------- napojení
/** Dá se projít z `key` přes hranu `e`? (obě dlaždice existují a obě mají průchod) */
export function isConnected(board: Board, key: HexKey, e: Edge): boolean {
  const a = board[key];
  const nKey = hexKey(neighbor(parseKey(key), e));
  const b = board[nKey];
  return !!a && !!b && hasEdge(a.openings, e) && hasEdge(b.openings, opposite(e));
}

/** Sousední dlaždice, na které se dá přímo dojít (bez portálů). */
export function adjacentConnected(board: Board, key: HexKey): HexKey[] {
  const h = parseKey(key);
  return EDGES.filter((e) => isConnected(board, key, e)).map((e) => hexKey(neighbor(h, e)));
}

/** Objevené kořenové průchody kromě `key`. */
export function portalTargets(board: Board, key: HexKey): HexKey[] {
  if (board[key]?.def !== "koren") return [];
  return (Object.keys(board) as HexKey[]).filter((k) => k !== key && board[k].def === "koren");
}

/** Hrany s průchodem, za kterými zatím nic není (kam jde prozkoumávat). */
export function frontierEdges(board: Board, key: HexKey): Edge[] {
  const t = board[key];
  if (!t) return [];
  const h = parseKey(key);
  return edgesOf(t.openings).filter((e) => !board[hexKey(neighbor(h, e))]);
}

/** Existuje na stole aspoň jeden volný průchod? */
export function anyFrontier(board: Board): boolean {
  return (Object.keys(board) as HexKey[]).some((k) => frontierEdges(board, k).length > 0);
}

/** Hrany vedoucí na prázdné místo bez ohledu na průchod – pro akci Prorazit zeď. */
export function wallEdges(board: Board, key: HexKey): Edge[] {
  const h = parseKey(key);
  return EDGES.filter((e) => !board[hexKey(neighbor(h, e))]);
}

export function infectedCount(board: Board): number {
  return Object.values(board).filter((t) => t.infected).length;
}

// ---------------------------------------------------------------- pokládání
/** Platná natočení karty, když se na ni vstupuje přes hranu `fromEdge` sousední dlaždice. */
export function allowedRotations(card: TileCard, fromEdge: Edge): number[] {
  return rotationsWithEdge(card.pattern, opposite(fromEdge));
}

/**
 * Natočení, která otevírají nejvíc nových volných průchodů (pomůcka pro boty / návrh v UI).
 * Vrací podmnožinu `allowedRotations`.
 */
export function bestRotations(board: Board, pos: HexKey, card: TileCard, fromEdge: Edge): number[] {
  const h = parseKey(pos);
  let best: number[] = [];
  let bestScore = -1;
  for (const rot of allowedRotations(card, fromEdge)) {
    const open = rotateMask(card.pattern, rot);
    const score = EDGES.filter((e) => hasEdge(open, e) && !board[hexKey(neighbor(h, e))]).length;
    if (score > bestScore) { best = [rot]; bestScore = score; }
    else if (score === bestScore) best.push(rot);
  }
  return best;
}

/** Vrchní karta balíčku (nebo undefined, když je prázdný). Mění `state.deck`. */
export function drawTile(state: GameState): TileCard | undefined {
  return state.deck.shift();
}

/** Vrátí kartu pod balíček (Kamenec). Srdce chrámu vrátit nelze. */
export function returnTileToBottom(state: GameState, card: TileCard): void {
  if (card.def === "srdce") throw new Error("Srdce chrámu se nesmí vrátit do balíčku");
  state.deck.push(card);
}

export type PlaceResult = { tile: TileState; events: GameEvent[] };

/**
 * Položí kartu na prázdné místo `pos` vedle dlaždice `from` (průzkum přes hranu `fromEdge`)
 * a vyhodnotí symbol: příšera ze sáčku, truhla, klíč, zamoření, královna.
 *
 * @param breakWall Prorazit zeď – otevře i hranu na dlaždici `from`, i když tam průchod nebyl.
 */
export function placeTile(
  state: GameState,
  from: HexKey,
  fromEdge: Edge,
  card: TileCard,
  rotation: number,
  opts: { breakWall?: boolean; player?: string } = {},
): PlaceResult {
  const fromTile = state.board[from];
  if (!fromTile) throw new Error(`Na ${from} není dlaždice`);
  const pos = hexKey(neighbor(parseKey(from), fromEdge));
  if (state.board[pos]) throw new Error(`Místo ${pos} je už obsazené`);
  if (!opts.breakWall && !hasEdge(fromTile.openings, fromEdge)) throw new Error(`Na hraně ${fromEdge} dlaždice ${from} není průchod`);
  const openings = rotateMask(card.pattern, rotation);
  if (!hasEdge(openings, opposite(fromEdge))) throw new Error(`Natočení ${rotation} nenavazuje na průchod`);

  if (opts.breakWall) fromTile.openings |= 1 << fromEdge;

  const def = TILES[card.def];
  const tile: TileState = {
    def: card.def, openings, monster: null, chest: false, items: [], infected: false,
    order: Object.keys(state.board).length,
  };
  state.board[pos] = tile;

  const events: GameEvent[] = [];
  if (opts.player) events.push({ type: "explore", player: opts.player, pos, tile: card.def });

  switch (def.symbol) {
    case "monster": {
      const m = state.monsterBag.pop();
      if (m) {
        tile.monster = m;
        events.push({ type: "monsterAppears", pos, monster: m });
      }
      break;
    }
    case "chest":
      tile.chest = true;
      break;
    case "key":
      tile.items.push("key");
      break;
    case "infected":
      tile.infected = true;
      events.push({ type: "infect", pos });
      break;
    case "queen":
      tile.monster = "queen";
      state.queen.pos = pos;
      events.push({ type: "monsterAppears", pos, monster: "queen" });
      break;
  }
  return { tile, events };
}
