/**
 * Rozmístění věcí na dlaždici a cíle kliknutí (větev 5). Čisté funkce bez scény → testy.
 *
 * Střed dlaždice patří příšeře / královně / truhle, hrdinové stojí v kruhu kolem,
 * předměty na zemi leží dál u okraje.
 */
import {
  EDGES, edgeBetween, exploreTarget, isConnected, opposite, parseKey, type Action, type Edge, type GameEvent, type HexKey, type PublicGame,
} from "@game/shared";

export type Slot = { x: number; z: number };

const HERO_RING = 1.15;
const ITEM_RING = 1.75;

/** Místo hrdiny na dlaždici: s příšerou uprostřed v kruhu, sám uprostřed. */
export function heroSlot(index: number, count: number, centerTaken: boolean): Slot {
  if (count === 1 && !centerTaken) return { x: 0, z: 0 };
  const a = Math.PI / 6 + (index / Math.max(count, 1)) * Math.PI * 2 + (centerTaken ? Math.PI / count : 0);
  const r = count === 1 ? HERO_RING : HERO_RING * (count > 3 ? 1.05 : 1);
  return { x: Math.sin(a) * r, z: Math.cos(a) * r };
}

/** Kde přesně na desce stojí hrdina: pole + místo na něm (stejně jako ho kreslí deska). */
export function heroPlace(g: PublicGame, id: string, byTile = playersByTile(g)): Slot & { key: HexKey } {
  const p = g.players[id];
  const here = byTile.get(p.pos) ?? [id];
  const t = g.board[p.pos];
  const centerTaken = !!t?.monster || !!t?.chest || g.queen.pos === p.pos;
  return { key: p.pos, ...heroSlot(here.indexOf(id), here.length, centerTaken) };
}

/** Místo předmětu na zemi (kruh u okraje, začíná na „severovýchodě“, ať se nepere s hrdiny). */
export function itemSlot(index: number): Slot {
  const a = -Math.PI / 3 + index * (Math.PI / 3.2);
  return { x: Math.sin(a) * ITEM_RING, z: -Math.cos(a) * ITEM_RING };
}

/** Odkud se nová dlaždice odkrývá: hrana směrem k poli, odkud hrdina přišel (`cameFrom`). */
export function entryEdge(key: HexKey, cameFrom: HexKey | null): Edge | null {
  return cameFrom ? edgeBetween(parseKey(key), parseKey(cameFrom)) : null;
}

/** Hráči na jednotlivých polích v pořadí tahů (pro sloty). */
export function playersByTile(g: PublicGame): Map<HexKey, string[]> {
  const out = new Map<HexKey, string[]>();
  for (const id of g.order) {
    const p = g.players[id];
    out.set(p.pos, [...(out.get(p.pos) ?? []), id]);
  }
  return out;
}

export type TargetKind = "move" | "explore" | "shoot" | "spell" | "burn";
export type Target = { key: HexKey; kind: TargetKind; action: Action };

/**
 * Akce, které mají cíl na desce → na co se dá kliknout. Na jedno pole může mířit víc akcí
 * (např. „Jít“ i „Seslat Kořenový skok“) – první v seznamu je hlavní.
 */
export function clickTargets(legal: readonly Action[], g: PublicGame, me: string): Map<HexKey, Target[]> {
  const pos = g.players[me]?.pos;
  const out = new Map<HexKey, Target[]>();
  const add = (key: HexKey, kind: TargetKind, action: Action) => out.set(key, [...(out.get(key) ?? []), { key, kind, action }]);
  for (const a of legal) {
    if (a.type === "move") add(a.to, "move", a);
    else if (a.type === "explore" && pos) add(exploreTarget(pos, a.edge), "explore", a);
    else if (a.type === "shoot") add(a.target, "shoot", a);
    else if (a.type === "castSpell" && a.target) add(a.target, "spell", a);
    else if (a.type === "burn" && a.target) add(a.target, "burn", a);
  }
  const rank: Record<TargetKind, number> = { move: 0, explore: 1, shoot: 2, burn: 3, spell: 4 };
  for (const list of out.values()) list.sort((a, b) => rank[a.kind] - rank[b.kind]);
  return out;
}

/** Ze které hrany se nová dlaždice „vysune“: první průchod navázaný na sousední dlaždici. */
export function revealEdge(g: PublicGame, key: HexKey): Edge | null {
  return EDGES.find((e) => isConnected(g.board, key, e)) ?? null;
}

/** Hrana nové dlaždice, kterou se do ní vchází (pro náhled pokládání). */
export const entryOf = (edge: Edge): Edge => opposite(edge);

/**
 * Mezizastávky pohybu o víc polí: server pošle jednu událost `move` na každý krok cesty,
 * figurka pak jde přes středy dlaždic (bez cílové – tu zná ze stavu). Hráči s pohybem o 1 pole tu nejsou.
 */
export function moveVia(events: readonly GameEvent[]): Map<string, HexKey[]> {
  const steps = new Map<string, HexKey[]>();
  for (const e of events) if (e.type === "move") steps.set(e.player, [...(steps.get(e.player) ?? []), e.to]);
  const out = new Map<string, HexKey[]>();
  for (const [player, keys] of steps) if (keys.length > 1) out.set(player, keys.slice(0, -1));
  return out;
}
