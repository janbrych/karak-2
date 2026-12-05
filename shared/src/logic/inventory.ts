/**
 * Inventář, truhly, kouzla mimo souboj a výměna (krok 2.7, pravidla 9).
 *
 * Sloty: 2 zbraně, 2 kouzla, 1 klíč, relikvie neomezeně (nedají se ztratit).
 * Sebrat / zahodit / použít kouzlo = 0 AB, otevřít truhlu = 1 AB, výměna = 1 AB.
 */
import { RULES } from "../config.ts";
import { SPELLS, SPELL_PYL_HEAL, TREASURES, type ItemId, type SpellId } from "../content/items.ts";
import { EDGES, hexKey, neighbor, parseKey, type HexKey } from "../hex.ts";
import { d6 } from "../rng.ts";
import type { GameEvent, GameState, PlayerId, PlayerState } from "../types.ts";
import { checkActor, fail, ok, pushLog, type ActionResult } from "./common.ts";
import { heal } from "./health.ts";
import { drawTreasure, gainTreasure } from "./items.ts";

type Slot = "weapon" | "spell" | "key" | "relic";

export function slotOf(item: ItemId): Slot {
  return item === "key" ? "key" : TREASURES[item].kind;
}

function slotItems(p: PlayerState, slot: Slot): ItemId[] {
  if (slot === "weapon") return p.weapons;
  if (slot === "spell") return p.spells;
  if (slot === "relic") return p.relics;
  return p.hasKey ? ["key"] : [];
}

function slotLimit(slot: Slot): number {
  return slot === "weapon" ? RULES.inventory.weapons : slot === "spell" ? RULES.inventory.spells : slot === "key" ? 1 : Infinity;
}

export function owns(p: PlayerState, item: ItemId): boolean {
  return slotItems(p, slotOf(item)).includes(item);
}

function addItem(p: PlayerState, item: ItemId): void {
  const slot = slotOf(item);
  if (slot === "key") p.hasKey = true;
  else if (slot === "weapon") p.weapons.push(item as never);
  else if (slot === "spell") p.spells.push(item as never);
  else p.relics.push(item as never);
}

function removeItem(p: PlayerState, item: ItemId): void {
  const slot = slotOf(item);
  if (slot === "key") { p.hasKey = false; return; }
  const arr = slotItems(p, slot);
  arr.splice(arr.indexOf(item), 1);
}

// ---------------------------------------------------------------- sebrat / zahodit
/**
 * Akce: sebrat předmět ze své dlaždice (0 AB).
 * Když je slot plný, musí hráč říct, co místo něj zahodí (`replace`).
 */
export function pickUp(state: GameState, playerId: PlayerId, item: ItemId, replace?: ItemId): ActionResult {
  const err = checkActor(state, playerId);
  if (err) return fail(err);
  const p = state.players[playerId];
  const tile = state.board[p.pos];
  const idx = tile.items.indexOf(item);
  if (idx < 0) return fail("Ten předmět tu neleží.");
  const slot = slotOf(item);
  const events: GameEvent[] = [];
  if (slotItems(p, slot).length >= slotLimit(slot)) {
    if (!replace) return fail(slot === "key" ? "Klíč už máš." : "Slot je plný – vyber, co zahodíš.");
    if (slotOf(replace) !== slot || !owns(p, replace)) return fail("Tohle za něj vyměnit nejde.");
    removeItem(p, replace);
    tile.items.push(replace);
    events.push({ type: "item", player: p.id, item: replace, action: "drop" });
  }
  tile.items.splice(tile.items.indexOf(item), 1);
  addItem(p, item);
  events.push({ type: "item", player: p.id, item, action: "pickup" });
  pushLog(state, events);
  return ok(events);
}

/** Akce: zahodit předmět na svou dlaždici (0 AB). Relikvie zahodit nejde. */
export function drop(state: GameState, playerId: PlayerId, item: ItemId): ActionResult {
  const err = checkActor(state, playerId);
  if (err) return fail(err);
  const p = state.players[playerId];
  if (slotOf(item) === "relic") return fail("Relikvie se nedají zahodit.");
  if (!owns(p, item)) return fail("Ten předmět nemáš.");
  removeItem(p, item);
  state.board[p.pos].items.push(item);
  const events: GameEvent[] = [{ type: "item", player: p.id, item, action: "drop" }];
  pushLog(state, events);
  return ok(events);
}

// ---------------------------------------------------------------- truhly
/**
 * Akce: otevřít truhlu na své dlaždici (1 AB).
 * Klíčem vždy; Šedka bez klíče na hod 6 (1 pokus za tah, AB se zaplatí i při neúspěchu).
 */
export function openChest(state: GameState, playerId: PlayerId, opts: { lockpick?: boolean } = {}): ActionResult {
  const err = checkActor(state, playerId);
  if (err) return fail(err);
  const turn = state.turn!;
  const p = state.players[playerId];
  const tile = state.board[p.pos];
  if (!tile.chest) return fail("Tady není truhla.");
  if (turn.ab < RULES.cost.openChest) return fail("Nemáš dost akčních bodů.");
  const events: GameEvent[] = [];

  if (opts.lockpick) {
    if (p.hero !== "sedka") return fail("Paklíč umí jen Šedka.");
    if (turn.lockpickUsed) return fail("Paklíč už jsi v tomto tahu zkoušela.");
    turn.ab -= RULES.cost.sedkaLockpick;
    turn.lockpickUsed = true;
    if (d6(state.rng) < RULES.sedkaLockMin) {
      events.push({ type: "chest", player: p.id, pos: p.pos, treasure: null });
      pushLog(state, events);
      return ok(events);
    }
  } else {
    if (!p.hasKey) return fail("Potřebuješ klíč.");
    turn.ab -= RULES.cost.openChest;
    p.hasKey = false;
    events.push({ type: "item", player: p.id, item: "key", action: "use" });
  }

  tile.chest = false;
  p.fame.chests += RULES.fame.chest;
  const treasure = drawTreasure(state);
  events.push({ type: "chest", player: p.id, pos: p.pos, treasure });
  if (treasure) gainTreasure(state, p, treasure, events);
  pushLog(state, events);
  return ok(events);
}

// ---------------------------------------------------------------- kouzla mimo souboj
/** Objevené svatyně (cíle Kořenového skoku). */
export function shrines(state: GameState): HexKey[] {
  return (Object.keys(state.board) as HexKey[]).filter((k) => state.board[k].def === "svatyne");
}

/**
 * Akce: použít kouzlo mimo souboj (0 AB).
 *  - Léčivý pyl: +3 životy, pryč jed i kletba
 *  - Kořenový skok: přesun na objevenou svatyni (`target`) – počítá se jako pohyb, po průzkumu nejde
 *  - Čistý vítr: vyčistí tvou a sousední dlaždice, Sporoměr −1, +1 slávy (max 1× za tah)
 */
export function castSpell(state: GameState, playerId: PlayerId, spell: SpellId, target?: HexKey): ActionResult {
  const err = checkActor(state, playerId);
  if (err) return fail(err);
  const p = state.players[playerId];
  const turn = state.turn!;
  if (!p.spells.includes(spell)) return fail("To kouzlo nemáš.");
  if (p.curse === "hands") return fail("Kletba Plesnivé ruce – nemůžeš používat kouzla.");
  if (SPELLS[spell].timing !== "anytime") return fail("Tohle kouzlo se používá jen v souboji.");

  const events: GameEvent[] = [];
  if (spell === "pyl") {
    heal(p, SPELL_PYL_HEAL, events);
    p.poison = 0;
    p.curse = null;
  } else if (spell === "skok") {
    if (turn.explored) return fail("Po průzkumu se už v tomto tahu nesmíš hýbat.");
    if (!target || !shrines(state).includes(target)) return fail("Vyber objevenou svatyni.");
    if (target === p.pos) return fail("Na svatyni už stojíš.");
    events.push({ type: "move", player: p.id, from: p.pos, to: target });
    p.pos = target;
    turn.cameFrom = null;
  } else if (spell === "vitr") {
    const here = parseKey(p.pos);
    const keys = [p.pos, ...EDGES.map((e) => hexKey(neighbor(here, e)))];
    let cleaned = 0;
    for (const k of keys) {
      const t = state.board[k];
      if (t?.infected) {
        t.infected = false;
        cleaned++;
        events.push({ type: "burn", player: p.id, pos: k });
      }
    }
    state.spore = Math.max(0, state.spore - 1);
    p.stats.burned += cleaned;
    if (cleaned > 0 && !turn.burnFameGiven) {
      p.fame.spores += RULES.fame.burn;
      turn.burnFameGiven = true;
    }
  }
  p.spells.splice(p.spells.indexOf(spell), 1);
  events.unshift({ type: "item", player: p.id, item: spell, action: "use" });
  pushLog(state, events);
  return ok(events);
}

// ---------------------------------------------------------------- výměna
function canHoldAfter(p: PlayerState, lose: ItemId[], gain: ItemId[]): boolean {
  for (const slot of ["weapon", "spell", "key"] as Slot[]) {
    const count = slotItems(p, slot).length - lose.filter((i) => slotOf(i) === slot).length + gain.filter((i) => slotOf(i) === slot).length;
    if (count > slotLimit(slot)) return false;
  }
  return true;
}

function ownsAll(p: PlayerState, items: ItemId[]): boolean {
  const pool = [...p.weapons, ...p.spells, ...(p.hasKey ? ["key" as const] : [])];
  for (const i of items) {
    const at = pool.indexOf(i as never);
    if (at < 0) return false;
    pool.splice(at, 1);
  }
  return true;
}

/** Akce: nabídnout výměnu hráči na stejné dlaždici. AB (1) se zaplatí, až druhý souhlasí. */
export function offerTrade(state: GameState, playerId: PlayerId, to: PlayerId, give: ItemId[], take: ItemId[]): ActionResult {
  const err = checkActor(state, playerId);
  if (err) return fail(err);
  const p = state.players[playerId];
  const other = state.players[to];
  if (!other || to === playerId) return fail("Neplatný hráč.");
  if (other.pos !== p.pos) return fail("Vyměňovat se dá jen na stejné dlaždici.");
  if (state.turn!.ab < RULES.cost.trade) return fail("Nemáš dost akčních bodů.");
  if (!give.length && !take.length) return fail("Výměna je prázdná.");
  if (give.concat(take).some((i) => slotOf(i) === "relic")) return fail("Relikvie se nedají vyměnit.");
  if (!ownsAll(p, give)) return fail("Nemáš všechny nabízené předměty.");
  if (!ownsAll(other, take)) return fail(`${other.name} nemá všechny chtěné předměty.`);
  if (!canHoldAfter(p, give, take) || !canHoldAfter(other, take, give)) return fail("Po výměně by se předměty nevešly do slotů.");
  state.turn!.trade = { from: playerId, to, give: [...give], take: [...take] };
  return ok();
}

/** Akce druhého hráče: přijmout / odmítnout nabídku. */
export function respondTrade(state: GameState, playerId: PlayerId, accept: boolean): ActionResult {
  const turn = state.turn;
  const offer = turn?.trade;
  if (!turn || !offer || offer.to !== playerId) return fail("Žádná nabídka pro tebe.");
  turn.trade = null;
  if (!accept) return ok();
  const a = state.players[offer.from];
  const b = state.players[offer.to];
  // znovu ověřit – mezitím se mohlo něco změnit
  if (a.pos !== b.pos || turn.ab < RULES.cost.trade || !ownsAll(a, offer.give) || !ownsAll(b, offer.take)
    || !canHoldAfter(a, offer.give, offer.take) || !canHoldAfter(b, offer.take, offer.give)) {
    return fail("Výměna už neplatí.");
  }
  turn.ab -= RULES.cost.trade;
  const events: GameEvent[] = [];
  for (const i of offer.give) { removeItem(a, i); addItem(b, i); events.push({ type: "item", player: b.id, item: i, action: "gain" }); }
  for (const i of offer.take) { removeItem(b, i); addItem(a, i); events.push({ type: "item", player: a.id, item: i, action: "gain" }); }
  pushLog(state, events);
  return ok(events);
}

/** Akce hráče na tahu: zrušit vlastní nabídku. */
export function cancelTrade(state: GameState, playerId: PlayerId): ActionResult {
  if (state.turn?.trade?.from !== playerId) return fail("Nemáš žádnou nabídku.");
  state.turn.trade = null;
  return ok();
}
