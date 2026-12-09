/**
 * Zrcadlení stavu hry do Colyseus Schema (krok 3.4).
 *
 * Herní logika pracuje s čistým JSON (`shared`). Po každé změně server zavolá `syncGame`,
 * která do Schema přepíše jen to, co se opravdu změnilo – Colyseus pak klientům pošle
 * jen rozdíly (pohne se figurka → přenese se jen nová pozice).
 * Tvar odpovídá `WireGame` ve `shared/src/view.ts`.
 */
import { schema, t, type ArraySchema, type MapSchema } from "@colyseus/schema";
import { buildingToWire, publicView, toWireTurn, type GameState } from "@game/shared";

export const FameSchema = schema({
  trophies: t.uint8(), chests: t.uint8(), relics: t.uint8(), queen: t.uint8(), spores: t.uint8(),
}, "Fame");

export const StatsSchema = schema({
  kills: t.uint16(), explored: t.uint16(), falls: t.uint16(), burned: t.uint16(),
}, "Stats");

export const ResSchema = schema({ houby: t.uint8(), krystaly: t.uint8() }, "Res");

export const GamePlayerSchema = schema({
  id: t.string(),
  name: t.string(),
  seat: t.uint8(),
  connected: t.boolean(),
  hero: t.string(),
  ready: t.boolean(),
  pos: t.string(),
  hp: t.int8(),
  maxHp: t.int8(),
  poison: t.uint8(),
  curse: t.string(),
  stunned: t.boolean(),
  weapons: t.array("string"),
  spells: t.array("string"),
  hasKey: t.boolean(),
  relics: t.array("string"),
  trophies: t.array("string"),
  res: t.ref(ResSchema),
  units: t.array("string"),
  built: t.array("string"),
  fame: t.ref(FameSchema),
  stats: t.ref(StatsSchema),
}, "GamePlayer");

export const TileSchema = schema({
  def: t.string(),
  openings: t.uint8(),
  monster: t.string(),
  chest: t.boolean(),
  items: t.array("string"),
  infected: t.boolean(),
  building: t.string(),
  stock: t.uint8(),
  order: t.uint16(),
}, "Tile");

export const TurnSchema = schema({
  player: t.string(),
  ab: t.int8(),
  explored: t.boolean(),
  burnFameGiven: t.boolean(),
  lockpickUsed: t.boolean(),
  cameFrom: t.string(),
  pending: t.string(),
  trade: t.string(),
  over: t.boolean(),
}, "Turn");

export const QueenSchema = schema({ hp: t.int8(), pos: t.string() }, "Queen");

export const GameSchema = schema({
  phase: t.string(),
  round: t.uint16(),
  order: t.array("string"),
  players: t.map(GamePlayerSchema),
  board: t.map(TileSchema),
  turn: t.ref(TurnSchema).optional(),
  queen: t.ref(QueenSchema),
  spore: t.uint8(),
  deckLeft: t.uint8(),
  piles: t.string(),
  monstersLeft: t.uint8(),
  treasuresLeft: t.uint8(),
  result: t.string(),
  log: t.array("string"),
}, "Game");

export type GameSchemaType = InstanceType<typeof GameSchema>;

type Obj = Record<string, unknown>;

/** Přepíše jednoduchá pole (text, číslo, ano/ne), jen když se liší. */
function assign(target: Obj, source: Obj, keys: string[]) {
  for (const k of keys) if (target[k] !== source[k]) target[k] = source[k];
}

/** Pole textů: změní se jen při rozdílu (a pak celé – jsou krátká). */
function syncArray(arr: ArraySchema<string>, values: readonly string[]) {
  if (arr.length === values.length && values.every((v, i) => arr[i] === v)) return;
  arr.clear();
  arr.push(...values);
}

/** Mapa: smaže zmizelé klíče, přidá nové, aktualizuje existující. */
function syncMap<S, V>(map: MapSchema<S>, record: Record<string, V>, create: () => S, update: (s: S, v: V) => void) {
  for (const key of [...map.keys()]) if (!(key in record)) map.delete(key);
  for (const [key, value] of Object.entries(record)) {
    let item = map.get(key);
    if (!item) { item = create(); update(item, value); map.set(key, item); }
    else update(item, value);
  }
}

const PLAYER_KEYS = ["id", "name", "seat", "connected", "ready", "pos", "hp", "maxHp", "poison", "stunned", "hasKey"];
const TILE_KEYS = ["def", "openings", "chest", "infected", "stock", "order"];
const TURN_KEYS = ["player", "ab", "explored", "burnFameGiven", "lockpickUsed", "cameFrom", "pending", "trade", "over"];

/** Úplný stav hry → Schema (jen veřejná část, jen změny). */
export function syncGame(s: GameSchemaType, game: GameState): void {
  const v = publicView(game);
  assign(s as unknown as Obj, v as unknown as Obj, ["phase", "round", "spore", "deckLeft", "monstersLeft", "treasuresLeft"]);
  const piles = JSON.stringify(v.piles);
  if (s.piles !== piles) s.piles = piles;
  syncArray(s.order, v.order);

  syncMap(s.players, v.players, () => new GamePlayerSchema(), (ps, p) => {
    assign(ps as unknown as Obj, p as unknown as Obj, PLAYER_KEYS);
    if (ps.hero !== (p.hero ?? "")) ps.hero = p.hero ?? "";
    if (ps.curse !== (p.curse ?? "")) ps.curse = p.curse ?? "";
    syncArray(ps.weapons, p.weapons);
    syncArray(ps.spells, p.spells);
    syncArray(ps.relics, p.relics);
    syncArray(ps.trophies, p.trophies);
    syncArray(ps.units, p.units);
    syncArray(ps.built, p.built);
    assign(ps.res as unknown as Obj, p.res, ["houby", "krystaly"]);
    assign(ps.fame as unknown as Obj, p.fame, ["trophies", "chests", "relics", "queen", "spores"]);
    assign(ps.stats as unknown as Obj, p.stats, ["kills", "explored", "falls", "burned"]);
  });

  syncMap(s.board, v.board, () => new TileSchema(), (ts, tile) => {
    assign(ts as unknown as Obj, tile as unknown as Obj, TILE_KEYS);
    const monster = tile.monster ?? "";
    if (ts.monster !== monster) ts.monster = monster;
    const building = buildingToWire(tile.building);
    if (ts.building !== building) ts.building = building;
    syncArray(ts.items, tile.items);
  });

  if (v.turn) {
    if (!s.turn) s.turn = new TurnSchema();
    assign(s.turn as unknown as Obj, toWireTurn(v.turn) as unknown as Obj, TURN_KEYS);
  } else if (s.turn) {
    s.turn = undefined;
  }

  if (s.queen.hp !== v.queen.hp) s.queen.hp = v.queen.hp;
  if (s.queen.pos !== (v.queen.pos ?? "")) s.queen.pos = v.queen.pos ?? "";

  const result = v.result ? JSON.stringify(v.result) : "";
  if (s.result !== result) s.result = result;
  syncArray(s.log, v.log.map((e) => JSON.stringify(e)));
}
