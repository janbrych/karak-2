/**
 * Datový model stavu hry (pravidla 4.0).
 * Stav je čistý JSON – herní logika v `shared/` je sada funkcí (stav, akce) → nový stav.
 */
import type { Edge, HexKey } from "./hex.ts";
import type { HeroId } from "./content/heroes.ts";
import type { ArmyToken, LootId, MonsterId } from "./content/monsters.ts";
import type { AmuletId, ItemId, SpellId, WeaponId } from "./content/items.ts";
import type { TileCard, TileDefId } from "./content/tiles.ts";
import type { BuildingId, Cost, ResId, UnitId } from "./content/city.ts";
import type { RngState } from "./rng.ts";

export type PlayerId = string;
export type Phase = "lobby" | "playing" | "ended";

export type PlayerStats = { kills: number; explored: number; wins: number; losses: number; outs: number };

export type PlayerState = {
  id: PlayerId;
  name: string;
  seat: number;
  connected: boolean;
  hero: HeroId | null;
  ready: boolean;

  pos: HexKey;
  hp: number;
  /** Bezvědomí: příští tah jen nabere životy. */
  out: boolean;

  weapons: WeaponId[];
  spells: SpellId[];
  amulet: AmuletId | null;

  res: Cost;
  /** Oddíly (kostky) v armádě. */
  units: UnitId[];
  /** Dílek s městem, nebo null. */
  city: HexKey | null;
  built: BuildingId[];

  /** Nejsilnější poražená skupina (bez bonusů). */
  fameBase: number;
  /** Vítězné body za jantary. */
  vp: number;
  bigStones: number;

  stats: PlayerStats;
};

export type TileState = {
  def: TileDefId;
  /** Volné hrany po natočení (bit = průchod, 0 = rokle). */
  openings: number;
  /** Skupiny příšer na dílku. */
  armies: ArmyToken[];
  /** Předměty ležící na dílku. */
  items: ItemId[];
  order: number;
};

export type ExploreInfo = { from: HexKey; edge: Edge; pos: HexKey };

/** Probíhající bitva. */
export type CombatPending = {
  kind: "combat";
  target: HexKey;
  boss: boolean;
  /** before = vybíráš oddíly; rolling = házíš kostkami jednou po druhé; after = po hodu (jiskry, přehoz, potvrzení). */
  stage: "before" | "rolling" | "after";
  /** Oddíly, které jdou do bitvy (indexy do `units`). */
  use: number[];
  /** Hozené kostky: index 0 = hrdina, dál oddíly v pořadí `use` (při `rolling` jen ty už hozené). */
  dice: { unit: UnitId | "hero"; face: number }[];
  jiskry: number;
  rerolled: boolean;
};

export type PendingChoice =
  | ({ kind: "rotateTile"; card: TileCard; allowedRotations: number[] } & ExploreInfo)
  | CombatPending;

/** Co hráč dělal naposledy – stavění, nábor a sbírání předmětů smí pokračovat bez další akce. */
export type SlotKind = "build" | "train" | "pickUp" | null;

export type TurnState = {
  player: PlayerId;
  /** Zbývající akce. */
  actions: number;
  /** Kroků v aktuálním slotu (před akcí smíš 1, Šedka 2). */
  moved: number;
  cont: SlotKind;
  /** Dílky, kde už se v tomto tahu sbíralo. */
  gathered: HexKey[];
  portalUsed: boolean;
  cameFrom: HexKey | null;
  pending: PendingChoice | null;
  /** Po bitvě tah končí. */
  over: boolean;
};

export type GameResult = { kind: "win"; winners: PlayerId[]; lastHit: PlayerId | null };

export type DieRoll = { unit: UnitId | "hero"; face: number; s: number; k: number };

export type GameEvent =
  | { type: "turnStart"; player: PlayerId; round: number }
  | { type: "move"; player: PlayerId; from: HexKey; to: HexKey }
  | { type: "explore"; player: PlayerId; pos: HexKey; tile: TileDefId }
  | { type: "armies"; pos: HexKey; tokens: ArmyToken[] }
  | { type: "combat"; player: PlayerId; target: HexKey; boss: boolean; dice: DieRoll[]; attack: number; strength: number; result: "win" | "loss"; wounds: number; lost: UnitId[] }
  | { type: "loot"; player: PlayerId; loot: LootId; monster: MonsterId | "queen"; dropped?: boolean }
  | { type: "guardDown"; player: PlayerId; left: number }
  | { type: "damage"; player: PlayerId; amount: number }
  | { type: "heal"; player: PlayerId; amount: number }
  | { type: "out"; player: PlayerId }
  | { type: "wake"; player: PlayerId }
  | { type: "gather"; player: PlayerId; pos: HexKey; got: Cost }
  | { type: "city"; player: PlayerId; pos: HexKey }
  | { type: "build"; player: PlayerId; building: BuildingId }
  | { type: "train"; player: PlayerId; unit: UnitId }
  | { type: "dismiss"; player: PlayerId; unit: UnitId }
  | { type: "item"; player: PlayerId; item: ItemId; action: "pickup" | "drop" | "use" }
  | { type: "steal"; player: PlayerId; from: PlayerId; got: Cost }
  | { type: "plague"; player: PlayerId; target: PlayerId; lost: Cost; city: boolean }
  | { type: "cure"; player: PlayerId }
  | { type: "gameOver"; result: GameResult };


export type GameState = {
  phase: Phase;
  round: number;
  order: PlayerId[];
  players: Record<PlayerId, PlayerState>;
  board: Record<HexKey, TileState>;
  turn: TurnState | null;
  /** Královna: dílek a zbývající stráže. */
  queen: { pos: HexKey | null; guards: number };
  /** Hráč, jehož město sužuje mor. */
  plague: PlayerId | null;
  /** Zbývající kostky oddílů ve společné zásobě. */
  stock: Record<UnitId, number>;

  /** Balíček dílků – nahoře I. stupeň, dole II. stupeň. Klienti vidí jen počty. */
  deck: TileCard[];
  /** Skryté před klienty: */
  bag: ArmyToken[];
  rng: RngState;

  result: GameResult | null;
  log: GameEvent[];
};
