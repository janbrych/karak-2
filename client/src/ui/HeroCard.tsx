/**
 * Karta mého hrdiny a inventář (krok 5.8) + lišta akcí, které se nedělají klikem na desku.
 *
 * Sloty: 2 zbraně, 2 kouzla, klíč, relikvie. Klik na předmět ukáže, co s ním jde (seslat, zahodit).
 * Server posílá jen `legal` (co smím); zahození a výměnu si UI skládá samo – server je stejně zkontroluje.
 */
import { useState } from "react";
import {
  BUILDINGS, HEROES, MONSTERS, RES_IDS, RESOURCES, RULES, TREASURES, UNITS, armyBonus, type Action, type ItemId, type PlayerState, type PublicGame,
} from "@game/shared";
import { actionLabel, itemName } from "./text.ts";
import { BOARD_ACTION, fameOf, portrait } from "./Hud.tsx";

/** Znak předmětu ve slotu. */
const ITEM_ICON: Record<ItemId, string> = {
  srp: "☾", palcat: "⚒", kopi: "↟", sekera: "⚔",
  jiskra: "✦", pyl: "❀", prehoz: "⟲", skok: "⤴", vitr: "≋",
  amulet: "◈", krystal: "◆", lampa: "♨", koruna: "♛", key: "⚿",
};

function itemInfo(id: ItemId): string {
  if (id === "key") return "Otevře jednu truhlu.";
  const d = TREASURES[id];
  if (d.kind === "weapon") return `+${d.bonus} k útoku${d.queenBonus !== d.bonus ? `, proti královně +${d.queenBonus}` : ""}. ${d.text === "–" ? "" : d.text}`;
  if (d.kind === "spell") return d.text;
  return `Relikvie: +${d.fame} slávy na konci hry.`;
}

export function HeroCard({ game, me, legal, onAction }: {
  game: PublicGame; me: string; legal: Action[]; onAction: (a: Action) => void;
}) {
  const p = game.players[me];
  const [open, setOpen] = useState<ItemId | null>(null);
  const [trade, setTrade] = useState<string | null>(null);
  if (!p?.hero) return null;
  const hero = HEROES[p.hero];
  const turn = game.turn;
  const myTurn = turn?.player === me;
  // zahodit / nabídnout výměnu jde jen v mém tahu bez rozhodnutí, které čeká
  const free = myTurn && !turn!.pending && !turn!.over && !turn!.trade && game.phase === "playing";

  const forItem = (id: ItemId): Action[] => [
    ...legal.filter((a) => a.type === "castSpell" && a.spell === id && !a.target),
    ...(free && (id === "key" || TREASURES[id].kind !== "relic") ? [{ type: "drop", item: id } as Action] : []),
  ];
  const ground = legal.filter((a) => a.type === "pickUp");
  const bar = legal.filter((a) => !BOARD_ACTION(a) || (a.type === "burn" && a.target === p.pos))
    .filter((a) => a.type !== "pickUp" && !(a.type === "castSpell" && !a.target))
    .filter((a) => a.type !== "combatRoll" && a.type !== "combatReroll"); // hod je v panelu souboje
  const mates = free ? game.order.filter((id) => id !== me && game.players[id].pos === p.pos) : [];

  const slot = (id: ItemId | undefined, kind: string, i: number) => (
    <button key={`${kind}${i}`} type="button" className={`slot ${kind}${id ? "" : " empty"}${open === id && id ? " open" : ""}`}
      disabled={!id} title={id ? `${itemName(id)} – ${itemInfo(id)}` : kind === "weapon" ? "Volný slot na zbraň" : "Volný slot na kouzlo"}
      onClick={() => id && setOpen(open === id ? null : id)}>
      <span className="slot-icon">{id ? ITEM_ICON[id] : ""}</span>
      <span className="slot-name">{id ? itemName(id) : { weapon: "zbraň", spell: "kouzlo", key: "klíč" }[kind]}</span>
    </button>
  );

  return (
    <div className="panel hero-card" data-testid="hero-card">
      <div className="hc-head">
        <img className="portrait big" src={portrait(p.hero)} alt="" />
        <div>
          <p className="hc-name">{hero.name} <span className="muted">{hero.title}</span></p>
          <p className="hc-stats">
            <span className="hp">{"❤".repeat(Math.max(0, p.hp))}<span className="lost">{"❤".repeat(Math.max(0, p.maxHp - p.hp))}</span></span>
            <span title="Síla – přičítá se k hodu">💪 {hero.strength >= 0 ? "+" : ""}{hero.strength}</span>
            {armyBonus(p) > 0 && <span title="Družina a Kovárna – přičítá se k hodu">⚑ +{armyBonus(p)}</span>}
            <span className="fame">★ {fameOf(p)}</span>
          </p>
          <p className="hc-ability"><b>{hero.ability}:</b> {hero.abilityText}</p>
        </div>
      </div>

      <div className="slots">
        {Array.from({ length: RULES.inventory.weapons }, (_, i) => slot(p.weapons[i], "weapon", i))}
        {Array.from({ length: RULES.inventory.spells }, (_, i) => slot(p.spells[i], "spell", i))}
        {slot(p.hasKey ? "key" : undefined, "key", 0)}
      </div>
      {(p.relics.length > 0 || p.trophies.length > 0) && (
        <p className="hc-extra">
          {p.relics.map((r, i) => <span key={i} className="relic" title={itemInfo(r)}>{ITEM_ICON[r]} {itemName(r)}</span>)}
          {p.trophies.length > 0 && (
            <span className="muted" title={p.trophies.map((m) => MONSTERS[m].name).join(", ")}>Trofeje: {p.trophies.length}</span>
          )}
        </p>
      )}

      <div className="camp-row" data-testid="camp">
        {RES_IDS.map((r) => (
          <span key={r} className="res" title={`${RESOURCES[r].name} – těží se na dlaždici ${r === "houby" ? "Houbový háj" : "Podzemní potok"}`}>
            {RESOURCES[r].icon} <b>{p.res?.[r] ?? 0}</b>
          </span>
        ))}
        <span className="army" title={`Družina (max. ${RULES.camp.maxUnits}) – jednotky se cvičí v Kasárnách`}>
          {Array.from({ length: RULES.camp.maxUnits }, (_, i) => {
            const u = p.units?.[i];
            return <span key={i} className={`unit${u ? "" : " empty"}`} title={u ? `${UNITS[u].name}: ${UNITS[u].text}` : "Volné místo v družině"}>{u ? UNITS[u].icon : "·"}</span>;
          })}
        </span>
        {(p.built ?? []).map((b) => (
          <span key={b} className="built" title={`${BUILDINGS[b].name}: ${BUILDINGS[b].text}`}>{BUILDINGS[b].icon}</span>
        ))}
      </div>

      {open && (
        <div className="item-detail">
          <p><b>{itemName(open)}</b> – {itemInfo(open)}</p>
          <div className="row wrap">
            {forItem(open).map((a, i) => (
              <button key={i} className="small" onClick={() => { onAction(a); setOpen(null); }}>{actionLabel(a, game)}</button>
            ))}
            {forItem(open).length === 0 && <span className="muted">{myTurn ? "Teď s ním nejde nic udělat." : "Počkej na svůj tah."}</span>}
          </div>
        </div>
      )}

      {ground.length > 0 && (
        <div className="ground">
          <span className="label">Na zemi</span>
          <div className="row wrap">
            {ground.map((a, i) => <button key={i} className="small" onClick={() => onAction(a)}>{actionLabel(a, game)}</button>)}
          </div>
        </div>
      )}

      {(bar.length > 0 || mates.length > 0) && (
        <div className="actions" data-testid="actions">
          {bar.map((a, i) => (
            <button key={i} className={`${a.type === "endTurn" || (a.type === "respondTrade" && !a.accept) ? "secondary small" : "small"}${a.type === "build" || a.type === "train" || a.type === "mine" ? " camp" : ""}`}
              title={a.type === "build" ? BUILDINGS[a.building].text : a.type === "train" ? UNITS[a.unit].text : undefined}
              onClick={() => onAction(a)}>
              {actionLabel(a, game)}
            </button>
          ))}
          {mates.map((id) => (
            <button key={id} className="secondary small" onClick={() => setTrade(trade === id ? null : id)}>
              ⇄ Výměna s {game.players[id].name}
            </button>
          ))}
        </div>
      )}
      {trade && free && (
        <TradeBox me={p} other={game.players[trade]} cost={RULES.cost.trade}
          onOffer={(give, take) => { onAction({ type: "offerTrade", to: trade, give, take }); setTrade(null); }}
          onClose={() => setTrade(null)} />
      )}
      {turn?.trade?.to === me && (
        <p className="hint trade-offer">
          <b>{game.players[turn.trade.from]?.name}</b> nabízí {turn.trade.give.map(itemName).join(", ") || "nic"}
          {" "}za {turn.trade.take.map(itemName).join(", ") || "nic"}.
        </p>
      )}
      {turn?.trade?.from === me && (
        <p className="hint">Čeká se, jestli {game.players[turn.trade.to]?.name} výměnu přijme…</p>
      )}
    </div>
  );
}

/** Výběr předmětů pro výměnu: co dám, co chci. */
function TradeBox({ me, other, cost, onOffer, onClose }: {
  me: PlayerState; other: PlayerState; cost: number;
  onOffer: (give: ItemId[], take: ItemId[]) => void; onClose: () => void;
}) {
  const items = (p: PlayerState): ItemId[] => [...p.weapons, ...p.spells, ...(p.hasKey ? ["key" as const] : [])];
  const [give, setGive] = useState<number[]>([]);
  const [take, setTake] = useState<number[]>([]);
  const toggle = (list: number[], set: (l: number[]) => void, i: number) => set(list.includes(i) ? list.filter((x) => x !== i) : [...list, i]);
  const mineItems = items(me), theirs = items(other);
  return (
    <div className="trade-box">
      <p className="label">Dám</p>
      <div className="row wrap">
        {mineItems.map((id, i) => (
          <button key={i} className={`chip${give.includes(i) ? " on" : ""}`} onClick={() => toggle(give, setGive, i)}>{ITEM_ICON[id]} {itemName(id)}</button>
        ))}
        {!mineItems.length && <span className="muted">nic nemáš</span>}
      </div>
      <p className="label">Chci od {other.name}</p>
      <div className="row wrap">
        {theirs.map((id, i) => (
          <button key={i} className={`chip${take.includes(i) ? " on" : ""}`} onClick={() => toggle(take, setTake, i)}>{ITEM_ICON[id]} {itemName(id)}</button>
        ))}
        {!theirs.length && <span className="muted">nic nemá</span>}
      </div>
      <div className="row">
        <button className="small grow" disabled={!give.length && !take.length}
          onClick={() => onOffer(give.map((i) => mineItems[i]), take.map((i) => theirs[i]))}>
          Nabídnout ({cost} AB)
        </button>
        <button className="secondary small" onClick={onClose}>Zrušit</button>
      </div>
    </div>
  );
}
