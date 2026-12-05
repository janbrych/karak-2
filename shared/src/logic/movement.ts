/**
 * Pohyb hrdiny (krok 2.4, pravidla 4.2 a 10.1).
 *
 * - Pohyb na sousední propojenou dlaždici stojí 1 AB (s kletbou Kořeny v nohou 2 AB).
 * - Kořenový průchod → jiný objevený kořenový průchod stojí 1 AB.
 * - Dlaždicí s příšerou se nedá projít – vstup na ni = souboj a konec pohybu.
 *   Šedka (Stín) jí projít smí, ale když na ní skončí, bojuje.
 * - Po průzkumu se v tahu už nesmí hýbat.
 * - Ostatní hrdinové pohyb neblokují.
 */
import { RULES } from "../config.ts";
import type { HexKey } from "../hex.ts";
import type { GameState, PlayerId, PlayerState } from "../types.ts";
import { adjacentConnected, portalTargets } from "./board.ts";
import { checkActor, fail, ok, pushLog, type ActionResult } from "./common.ts";

export type StepKind = "walk" | "portal";

export type Reach = {
  /** Celková cena v AB. */
  cost: number;
  /** Cesta od aktuální pozice (včetně startu i cíle). */
  path: HexKey[];
  /** Druh každého kroku (path.length − 1 prvků). */
  steps: StepKind[];
  /** Na cílové dlaždici je příšera → pohyb skončí soubojem. */
  combat: boolean;
};

export function walkCost(p: PlayerState): number {
  return p.curse === "roots" ? 2 : RULES.cost.move;
}

/**
 * Všechna pole, kam se hrdina dostane s `budget` AB (Dijkstra – kroky mají různou cenu).
 * Výchozí pole je ve výsledku s cenou 0.
 */
export function reachable(state: GameState, playerId: PlayerId, budget: number): Map<HexKey, Reach> {
  const p = state.players[playerId];
  const start = p.pos;
  const walk = walkCost(p);
  const sedka = p.hero === "sedka";
  const out = new Map<HexKey, Reach>([[start, { cost: 0, path: [start], steps: [], combat: false }]]);
  const queue: HexKey[] = [start];

  while (queue.length) {
    queue.sort((a, b) => out.get(a)!.cost - out.get(b)!.cost);
    const cur = queue.shift()!;
    const here = out.get(cur)!;
    // z dlaždice s příšerou se dál nepokračuje (kromě Šedky; start je vždy průchozí)
    if (cur !== start && here.combat && !sedka) continue;

    const options: [HexKey, StepKind, number][] = [
      ...adjacentConnected(state.board, cur).map((k) => [k, "walk", walk] as [HexKey, StepKind, number]),
      ...portalTargets(state.board, cur).map((k) => [k, "portal", RULES.cost.portal] as [HexKey, StepKind, number]),
    ];
    for (const [next, kind, stepCost] of options) {
      const cost = here.cost + stepCost;
      if (cost > budget) continue;
      const prev = out.get(next);
      if (prev && prev.cost <= cost) continue;
      out.set(next, {
        cost,
        path: [...here.path, next],
        steps: [...here.steps, kind],
        combat: !!state.board[next].monster,
      });
      queue.push(next);
    }
  }
  return out;
}

/** Pole, kam se hrdina může v tomto tahu pohnout (bez výchozího). Prázdné, když nemůže. */
export function legalMoves(state: GameState, playerId: PlayerId): Map<HexKey, Reach> {
  if (checkActor(state, playerId)) return new Map();
  const turn = state.turn!;
  if (turn.explored) return new Map();
  const all = reachable(state, playerId, turn.ab);
  all.delete(state.players[playerId].pos);
  return all;
}

/**
 * Akce: přesun hrdiny na `target` nejlevnější cestou.
 * Když je na cíli příšera, nastaví se čekání na souboj (vyhodnotí krok 2.6).
 */
export function move(state: GameState, playerId: PlayerId, target: HexKey): ActionResult {
  const err = checkActor(state, playerId);
  if (err) return fail(err);
  const turn = state.turn!;
  if (turn.explored) return fail("Po průzkumu se už v tomto tahu nesmíš hýbat.");
  const p = state.players[playerId];
  if (target === p.pos) return fail("Na tomhle poli už stojíš.");
  if (!state.board[target]) return fail("Tam není žádná dlaždice.");

  const r = reachable(state, playerId, turn.ab).get(target);
  if (!r) return fail("Tam se s tvými akčními body nedostaneš.");

  const events = r.path.slice(1).map((to, i) => ({ type: "move" as const, player: playerId, from: r.path[i], to }));
  turn.ab -= r.cost;
  turn.cameFrom = r.path[r.path.length - 2];
  p.pos = target;

  if (r.combat) {
    turn.pending = { kind: "combat", target, ranged: false, spellsBefore: true };
  }
  pushLog(state, events);
  return ok(events);
}
