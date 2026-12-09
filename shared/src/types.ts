/**
 * Datový model stavu hry (krok 2.2).
 *
 * Stav je čistý JSON (žádné třídy) – herní logika v `shared/` je sada funkcí
 * (stav, akce) → nový stav. Server stav drží a synchronizuje na klienty (krok 3.4),
 * klient z něj jen kreslí 3D scénu.
 */
import type { LootId } from "./content/loot.ts";
import type { Edge, EdgeMask, HexKey } from "./hex.ts";
import type { HeroId } from "./content/heroes.ts";
import type { MonsterId } from "./content/monsters.ts";
import type { ItemId, RelicId, SpellId, TreasureId, WeaponId } from "./content/items.ts";
import type { TileCard, TileDefId } from "./content/tiles.ts";
import type { BuildingId, Cost, ResId, UnitId } from "./content/camp.ts";
import type { RngState } from "./rng.ts";

export type PlayerId = string;

export type Phase = "lobby" | "playing" | "ended";

export type Curse = "roots" | "hands" | "mist";

export const CURSES: Record<Curse, { name: string; text: string }> = {
  roots: { name: "Kořeny v nohou", text: "Pohyb stojí 2 AB místo 1." },
  hands: { name: "Plesnivé ruce", text: "Nemůžeš používat kouzla." },
  mist: { name: "Mlha v hlavě", text: "Nemůžeš provést průzkum." },
};

export type FameSource = "trophies" | "chests" | "relics" | "queen" | "spores";

export type FameBreakdown = Record<FameSource, number>;

export type PlayerStats = {
  kills: number;
  explored: number;
  falls: number;
  burned: number;
};

export type PlayerState = {
  id: PlayerId;
  name: string;
  /** Pořadí připojení – určuje pořadí tahů. */
  seat: number;
  connected: boolean;
  hero: HeroId | null;
  /** Lobby: hráč potvrdil výběr hrdiny. */
  ready: boolean;

  pos: HexKey;
  hp: number;
  maxHp: number;
  poison: number;
  curse: Curse | null;
  stunned: boolean;

  weapons: WeaponId[];
  spells: SpellId[];
  hasKey: boolean;
  relics: RelicId[];
  trophies: MonsterId[];

  /** Vytěžené suroviny (pravidla 15). */
  res: Cost;
  /** Družina – vycvičené jednotky. */
  units: UnitId[];
  /** Postavené budovy (každý druh max. jednou). */
  built: BuildingId[];

  fame: FameBreakdown;
  stats: PlayerStats;
};

/** Budova na dlaždici. */
export type Building = { kind: BuildingId; owner: PlayerId };

export type TileState = {
  def: TileDefId;
  /** Průchody po natočení. */
  openings: EdgeMask;
  monster: MonsterId | "queen" | null;
  chest: boolean;
  /** Předměty ležící na dlaždici (klíče, zahozené / upuštěné poklady). */
  items: ItemId[];
  infected: boolean;
  /** Budova (Tábor, Kovárna, Kasárna), nebo null. */
  building: Building | null;
  /** Zbývající suroviny k vytěžení (háj, potok), jinde 0. */
  stock: number;
  /** Pořadí položení – pro animaci a log. */
  order: number;
};

/** Stav právě probíhajícího tahu. */
export type TurnState = {
  player: PlayerId;
  ab: number;
  /** V tomto tahu už hrdina prozkoumával (jen pro přehled – průzkumů může být víc). */
  explored: boolean;
  /** Sláva za spálení spor už v tomto tahu přidělena (max 1× za tah). */
  burnFameGiven: boolean;
  /** Šedka už v tomto tahu zkoušela paklíč. */
  lockpickUsed: boolean;
  /** Dlaždice, ze které hrdina přišel – pro ústup po souboji. */
  cameFrom: HexKey | null;
  /** Čeká se na rozhodnutí hráče (natočení dlaždice / volba Kamence / souboj). */
  pending: PendingChoice | null;
  /** Tah skončil (po souboji) – zbývá jen ukončit tah. */
  over: boolean;
  /** Nabídka výměny čekající na odpověď druhého hráče. */
  trade: TradeOffer | null;
};

/** Průzkum: odkud, přes kterou hranu a kam se nová dlaždice položí. */
export type ExploreInfo = {
  /** Dlaždice, na které hrdina stál. */
  from: HexKey;
  /** Hrana dlaždice `from`, přes kterou se prozkoumává. */
  edge: Edge;
  /** Prázdné místo, kam se dlaždice položí (a kam hrdina vstoupí). */
  pos: HexKey;
  /** Prorazit zeď: hrana `from` se otevře, i když tam průchod nebyl. */
  breakWall: boolean;
};

/** Rozhodnutí, na které server čeká, než tah může pokračovat. */
export type PendingChoice =
  | ({ kind: "rotateTile"; card: TileCard; allowedRotations: number[] } & ExploreInfo)
  | ({ kind: "chooseTile"; cards: [TileCard, TileCard] } & ExploreInfo)
  | CombatPending;

/**
 * Probíhající souboj.
 * - `before`: hráč může použít Ohnivou jiskru a pak hodit (`combatRoll`).
 * - `after`: hod padl, hráč prohrává / remízuje a má Přehoz osudu – rozhodne `combatReroll`.
 */
export type CombatPending = {
  kind: "combat";
  target: HexKey;
  ranged: boolean;
  stage: "before" | "after";
  dice: [number, number] | null;
  jiskra: boolean;
};

/** Výměna předmětů mezi hráči na stejné dlaždici (oba musí souhlasit). */
export type TradeOffer = {
  from: PlayerId;
  to: PlayerId;
  /** Co dává hráč na tahu. */
  give: ItemId[];
  /** Co chce od druhého hráče. */
  take: ItemId[];
};

export type QueenState = {
  hp: number;
  pos: HexKey | null;
};

export type GameResult =
  | { kind: "win"; winners: PlayerId[]; lastHit: PlayerId }
  | { kind: "loss" };

/** Záznam do logu událostí – klient z něj dělá texty a spouští animace. */
export type GameEvent =
  | { type: "turnStart"; player: PlayerId; round: number }
  | { type: "move"; player: PlayerId; from: HexKey; to: HexKey }
  | { type: "explore"; player: PlayerId; pos: HexKey; tile: TileDefId }
  | { type: "monsterAppears"; pos: HexKey; monster: MonsterId | "queen" }
  | { type: "combat"; player: PlayerId; target: HexKey; monster: MonsterId | "queen"; dice: [number, number]; attack: number; strength: number; result: "win" | "draw" | "loss" }
  | { type: "damage"; player: PlayerId; amount: number; reason: string }
  | { type: "heal"; player: PlayerId; amount: number }
  | { type: "poison"; player: PlayerId; total: number }
  | { type: "curse"; player: PlayerId; curse: Curse }
  | { type: "fall"; player: PlayerId; respawn: HexKey }
  | { type: "item"; player: PlayerId; item: ItemId; action: "pickup" | "drop" | "use" | "gain" }
  | { type: "chest"; player: PlayerId; pos: HexKey; treasure: TreasureId | null }
  | { type: "burn"; player: PlayerId; pos: HexKey }
  | { type: "infect"; pos: HexKey }
  | { type: "sporeRoll"; die: number; spore: number }
  | { type: "mine"; player: PlayerId; pos: HexKey; res: ResId }
  | { type: "loot"; player: PlayerId; loot: LootId; monster: MonsterId }
  | { type: "build"; player: PlayerId; pos: HexKey; building: BuildingId }
  | { type: "train"; player: PlayerId; unit: UnitId }
  | { type: "unitLost"; player: PlayerId; unit: UnitId; saved: boolean }
  | { type: "queenHit"; player: PlayerId; hpLeft: number }
  | { type: "gameOver"; result: GameResult };

export type GameState = {
  phase: Phase;
  round: number;
  /** Hráči v pořadí tahů. */
  order: PlayerId[];
  players: Record<PlayerId, PlayerState>;
  board: Record<HexKey, TileState>;
  turn: TurnState | null;
  queen: QueenState;
  spore: number;

  /** Balíček dlaždic rubem nahoru – táhne se vždy vrchní (náhodná) karta. Klienti vidí jen počet. */
  deck: TileCard[];
  /** Skryté před klienty: */
  monsterBag: MonsterId[];
  treasureBag: TreasureId[];
  /** Sáček kořisti z příšer – plní se při prvním losu a po vyprázdnění znovu. */
  lootBag: LootId[];
  rng: RngState;

  result: GameResult | null;
  /** Posledních N událostí. */
  log: GameEvent[];
};

export const emptyFame = (): FameBreakdown => ({ trophies: 0, chests: 0, relics: 0, queen: 0, spores: 0 });

export const totalFame = (p: Pick<PlayerState, "fame">): number =>
  Object.values(p.fame).reduce((a, b) => a + b, 0);
