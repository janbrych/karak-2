/**
 * Počítačový hráč (vylepšení 8): jednoduchá strategie nad povolenými akcemi.
 *
 * Pořadí přání: dořešit čekající rozhodnutí (souboj, dlaždice, výměna) → sebrat poklad / otevřít truhlu →
 * cvičit / stavět / těžit → při málo životech odpočívat → prozkoumávat → jít k pokladu, jinak náhodně → ukončit tah.
 * Nikdy nevrátí akci, která není v `legalActions` – server ji navíc stejně zkontroluje.
 */
import type { GameState, PlayerId } from "../types.ts";
import { adjacentConnected, bestRotations, frontierEdges, portalTargets } from "./board.ts";
import type { HexKey } from "../hex.ts";
import { attackBonus, enemyStrength, winChance } from "./combat.ts";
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
  const rot = of("rotateTile");
  const pend = state.turn?.pending;
  if (rot.length && pend?.kind === "rotateTile") {
    // natočení s nejvíc novými průchody (ať je kam dál prozkoumávat)
    const best = bestRotations(state.board, pend.pos, pend.card, pend.edge);
    return rot.find((a) => best.includes(a.rotation)) ?? pick(rot);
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

  // houba roste → pálit spory (na své dlaždici, Žár i vedle)
  const burnA = of("burn");
  if (burnA.length && (state.spore >= 5 || rnd() < 0.3)) return burnA[0];

  // málo životů → odpočinek
  const rest = of("rest");
  if (rest.length && p.hp <= Math.ceil(p.maxHp / 3)) return rest[0];

  // průzkum posouvá hru dopředu – ale nová dlaždice = příšera, se zraněním radši ne
  const explore = of("explore");
  if (explore.length && p.hp > 2 && rnd() < 0.85) return pick(explore);

  // pohyb: k truhle nebo předmětům, jinak náhodně; se zraněním ne k příšeře
  // do příšery jen se slušnou šancí (královnu zkusí, když je při síle)
  const odds = (key: HexKey) => winChance(attackBonus(p, key === state.queen.pos), enemyStrength(state, key));
  const moves = of("move").filter((a) => {
    const m = state.board[a.to]?.monster;
    if (!m) return true;
    return p.hp > 2 && (m === "queen" ? p.hp >= 4 : odds(a.to) >= 0.4);
  });
  const loot = moves.filter((a) => state.board[a.to]?.chest || (state.board[a.to]?.items.length ?? 0) > 0);
  if (loot.length) return pick(loot);
  // k cíli: královna (když je objevená a hrdina je při síle), jinak nejbližší neprozkoumaný průchod
  const goals = state.queen.pos && p.hp >= 4 ? [state.queen.pos]
    : (Object.keys(state.board) as HexKey[]).filter((k) => !state.board[k].monster && frontierEdges(state.board, k).length > 0);
  if (goals.length && moves.length) {
    // přes příšeru, kterou si bot netroufne porazit, cesta nevede
    const blocked = (k: HexKey) => !!state.board[k].monster && !goals.includes(k) && (p.hp <= 2 || odds(k) < 0.4);
    const dist = distances(state, goals, blocked);
    const here = dist.get(p.pos) ?? Infinity;
    const best = Math.min(...moves.map((a) => dist.get(a.to) ?? Infinity));
    if (best < here && rnd() < 0.85) return pick(moves.filter((a) => (dist.get(a.to) ?? Infinity) === best));
  }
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

/** Vzdálenost (v krocích) každé dlaždice k nejbližšímu cíli – průchody i kořenové portály. */
function distances(state: GameState, goals: HexKey[], blocked: (k: HexKey) => boolean): Map<HexKey, number> {
  const dist = new Map<HexKey, number>(goals.map((g) => [g, 0]));
  const queue = [...goals];
  while (queue.length) {
    const cur = queue.shift()!;
    const d = dist.get(cur)!;
    for (const n of [...adjacentConnected(state.board, cur), ...portalTargets(state.board, cur)]) {
      if (!dist.has(n) && !blocked(n)) { dist.set(n, d + 1); queue.push(n); }
    }
  }
  return dist;
}
