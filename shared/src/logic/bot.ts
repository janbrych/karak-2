/**
 * Počítačový hráč (vylepšení 8): jednoduchá strategie nad povolenými akcemi.
 *
 * Pořadí přání: dořešit čekající rozhodnutí (souboj, dlaždice, výměna) → sebrat poklad / otevřít truhlu →
 * cvičit / stavět / těžit → při málo životech odpočívat → prozkoumávat → jít k pokladu, jinak náhodně → ukončit tah.
 * Nikdy nevrátí akci, která není v `legalActions` – server ji navíc stejně zkontroluje.
 */
import type { GameState, PlayerId } from "../types.ts";
import { placementScore } from "./board.ts";
import { TREASURES, type TreasureId } from "../content/items.ts";
import { legalActions, type Action } from "./actions.ts";

/** Kdo teď musí jednat: adresát nabídky výměny, jinak hráč na tahu. */
export function actorOf(state: GameState): PlayerId | null {
  const turn = state.turn;
  if (!turn) return null;
  return turn.trade ? turn.trade.to : turn.player;
}

export function botChoice(state: GameState, id: PlayerId, rnd: () => number = Math.random): Action | null {
  const acts = legalActions(state, id);
  if (!acts.length) return null;
  const p = state.players[id];
  const of = <T extends Action["type"]>(type: T) => acts.filter((a): a is Extract<Action, { type: T }> => a.type === type);
  const pick = <T>(list: T[]): T => list[Math.floor(rnd() * list.length)];

  // čekající rozhodnutí
  const decline = of("respondTrade").find((a) => !a.accept);
  if (decline) return decline;
  if (of("cancelTrade").length) return of("cancelTrade")[0];
  if (of("chooseTile").length) return pick(of("chooseTile"));
  const place = of("placeTile");
  if (place.length && state.turn?.pending?.kind === "placeTile") {
    // nejvíc navázaných a nových průchodů; mezi stejně dobrými náhodně
    const card = state.turn.pending.card;
    const score = (a: (typeof place)[number]) => placementScore(state.board, a.at, card, a.rotation);
    const best = Math.max(...place.map(score));
    return pick(place.filter((a) => score(a) === best));
  }
  const reroll = of("combatReroll");
  if (reroll.length) return reroll.find((a) => a.use) ?? reroll[0]; // přehoz osudu vždy využít
  const roll = of("combatRoll");
  if (roll.length) return roll.find((a) => a.jiskra) ?? roll[0];

  // poklady: radši volný slot než výměnu za starý předmět
  // (výměna jen za silnější zbraň – jinak by bot předměty přehazoval dokola)
  const pickUp = of("pickUp").filter((a) => {
    if (!a.replace) return true;
    const n = TREASURES[a.item as TreasureId], o = TREASURES[a.replace as TreasureId];
    return n?.kind === "weapon" && o?.kind === "weapon" && n.bonus > o.bonus;
  });
  if (pickUp.length) return pickUp.find((a) => !a.replace) ?? pickUp[0];
  if (of("openChest").length) return of("openChest")[0];

  // družina a stavby (pravidla 15): cvičit, stavět Tábor → Kasárna → Kovárna, těžit
  const trainA = of("train");
  if (trainA.length) return trainA.find((a) => a.unit === "golem") ?? trainA[0];
  const buildA = of("build");
  for (const b of ["tabor", "kasarna", "kovarna"] as const) {
    const a = buildA.find((x) => x.building === b);
    if (a && rnd() < 0.8) return a;
  }
  const mineA = of("mine");
  if (mineA.length && rnd() < 0.9) return mineA[0];

  // málo životů → odpočinek
  const rest = of("rest");
  if (rest.length && p.hp <= Math.ceil(p.maxHp / 3)) return rest[0];

  // průzkum posouvá hru dopředu
  const draw = of("drawPile");
  if (draw.length && rnd() < 0.85) return pick(draw);

  // pohyb: k truhle nebo předmětům, jinak náhodně; se zraněním ne k příšeře
  const moves = of("move").filter((a) => p.hp > 2 || !state.board[a.to]?.monster);
  const loot = moves.filter((a) => state.board[a.to]?.chest || (state.board[a.to]?.items.length ?? 0) > 0);
  if (loot.length) return pick(loot);
  // k surovinám (háj, potok se zásobami) nebo zpět do vlastních Kasáren, když je na družinu
  const camp = moves.filter((a) => {
    const t = state.board[a.to];
    if (!t || t.monster) return false;
    if (t.stock > 0 && !t.infected) return true;
    return t.building?.kind === "kasarna" && t.building.owner === id && p.units.length < 2 && (p.res.houby >= 2 || p.res.krystaly >= 3);
  });
  if (camp.length && rnd() < 0.5) return pick(camp);
  if (moves.length && rnd() < 0.7) return pick(moves);

  if (rest.length && p.hp < p.maxHp) return rest[0];
  return of("endTurn")[0] ?? acts[0];
}
