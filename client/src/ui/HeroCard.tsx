/**
 * Karta mého hrdiny: životy, sláva (= limit armády), inventář (2 zbraně, 3 kouzla, 1 amulet),
 * suroviny, oddíly, město a lišta akcí, které se nedělají klikem na desku
 * (léčení, sběr, město, stavba, najímání, sebrání, Lepkavé prsty, konec tahu).
 */
import { useState } from "react";
import {
  BUILDINGS, BUILDING_IDS, HEROES, ITEMS, RES_IDS, RESOURCES, RULES, UNITS, actionsPerTurn, armySize, costText, fame,
  type Action, type ItemId, type PublicGame,
} from "@game/shared";
import { actionLabel } from "./text.ts";
import { BOARD_ACTION, portrait } from "./Hud.tsx";

const COMBAT = new Set<Action["type"]>(["combatRoll", "combatThrow", "combatSpell", "combatReroll", "combatFinish"]);

export function HeroCard({ game, me, legal, onAction }: {
  game: PublicGame; me: string; legal: Action[]; onAction: (a: Action) => void;
}) {
  const p = game.players[me];
  const [open, setOpen] = useState<ItemId | null>(null);
  const [cityOpen, setCityOpen] = useState(false);
  if (!p?.hero) return null;
  const hero = HEROES[p.hero];
  const turn = game.turn;
  const myTurn = turn?.player === me;
  const limit = fame(p);
  const plague = game.plague === me;

  const ground = legal.filter((a) => a.type === "pickUp");
  const builds = legal.filter((a): a is Extract<Action, { type: "build" }> => a.type === "build");
  const trains = legal.filter((a): a is Extract<Action, { type: "train" }> => a.type === "train");
  const dismisses = legal.filter((a): a is Extract<Action, { type: "dismiss" }> => a.type === "dismiss");
  const bar = legal.filter((a) => !BOARD_ACTION(a) && !COMBAT.has(a.type))
    .filter((a) => a.type !== "pickUp" && a.type !== "build" && a.type !== "train" && a.type !== "dismiss");

  const slot = (id: ItemId | undefined, kind: "weapon" | "spell" | "amulet", i: number) => (
    <button key={`${kind}${i}`} type="button" className={`slot ${kind}${id ? "" : " empty"}${open === id && id ? " open" : ""}`}
      disabled={!id} title={id ? `${ITEMS[id].name} – ${ITEMS[id].text}` : { weapon: "Volný slot na zbraň", spell: "Volný slot na kouzlo", amulet: "Volný slot na amulet" }[kind]}
      onClick={() => id && setOpen(open === id ? null : id)}>
      <span className="slot-icon">{id ? ITEMS[id].icon : ""}</span>
      <span className="slot-name">{id ? ITEMS[id].name : { weapon: "zbraň", spell: "kouzlo", amulet: "amulet" }[kind]}</span>
    </button>
  );

  return (
    <div className="panel hero-card" data-testid="hero-card">
      <div className="hc-head">
        <img className="portrait big" src={portrait(p.hero)} alt="" />
        <div>
          <p className="hc-name">{hero.name} <span className="muted">{hero.title}</span></p>
          <p className="hc-stats">
            <span className="hp" title={`Životy ${p.hp}/${RULES.hp}`}>{"❤".repeat(Math.max(0, p.hp))}<span className="lost">{"❤".repeat(Math.max(0, RULES.hp - p.hp))}</span></span>
            <span className="fame" title="Sláva = kolik oddílů smíš mít (nejsilnější poražená skupina + bonusy)">★ {limit}</span>
            <span title="Vítězné body (jantary)">🔶 {String(p.vp).replace(".", ",")}</span>
            <span title="Akcí za tah">⚡ {actionsPerTurn(p)}</span>
          </p>
          <p className="hc-ability"><b>{hero.ability}:</b> {hero.abilityText}</p>
        </div>
      </div>

      <div className="slots">
        {Array.from({ length: RULES.inventory.weapons }, (_, i) => slot(p.weapons[i], "weapon", i))}
        {Array.from({ length: RULES.inventory.spells }, (_, i) => slot(p.spells[i], "spell", i))}
        {slot(p.amulet ?? undefined, "amulet", 0)}
      </div>
      {open && <p className="item-detail"><b>{ITEMS[open].name}</b> – {ITEMS[open].text}</p>}

      <div className="camp-row" data-testid="camp">
        {RES_IDS.map((r) => (
          <span key={r} className="res" title={`${RESOURCES[r].name} – sbírá se na dílcích s ikonkou ${RESOURCES[r].icon}`}>
            {RESOURCES[r].icon} <b>{p.res[r]}</b>
          </span>
        ))}
        <span className="army" title={`Oddíly: ${armySize(p)}/${limit} (limit = sláva ★)`}>
          {p.units.map((u, i) => <span key={i} className="unit" title={`${UNITS[u].name}: ${UNITS[u].text}`}>{UNITS[u].icon}</span>)}
          {Array.from({ length: Math.max(0, limit - armySize(p)) }, (_, i) => <span key={`e${i}`} className="unit empty" title="Volné místo – najmi oddíl ve městě">·</span>)}
        </span>
      </div>

      <div className="city-row">
        <button type="button" className="secondary small grow" onClick={() => setCityOpen((o) => !o)} aria-expanded={cityOpen}>
          🏰 {p.city ? `Město (${p.built.length}/6 budov)` : "Bez města"}{plague ? " · ☠ mor" : ""} {cityOpen ? "▾" : "▸"}
        </button>
      </div>
      {cityOpen && (
        <div className="city-box">
          {!p.city && <p className="muted">Město založíš za 🪵2 na prázdném dílku úrovně I/II (ne na Bráně, ne u příšer).</p>}
          <ul className="buildings">
            {BUILDING_IDS.map((b) => {
              const have = p.built.includes(b);
              const can = builds.find((a) => a.building === b);
              return (
                <li key={b} className={have ? "have" : ""}>
                  <span>{BUILDINGS[b].icon} <b>{BUILDINGS[b].name}</b> <span className="muted">{costText(BUILDINGS[b].cost)}</span></span>
                  <span className="muted small-text">{BUILDINGS[b].text}</span>
                  {have ? <span className="tag">postaveno</span>
                    : can ? <button className="small" onClick={() => onAction(can)}>Postavit</button> : null}
                </li>
              );
            })}
          </ul>
          {plague && <p className="err">Město má mor – nejde najímat. Vyléč se v Bráně.</p>}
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

      {trains.length > 0 && (
        <div className="ground">
          <span className="label">Najmout oddíl (máš {armySize(p)}/{limit})</span>
          <div className="row wrap">
            {trains.map((a, i) => <button key={i} className="small camp" title={UNITS[a.unit].text} onClick={() => onAction(a)}>{actionLabel(a, game)}</button>)}
          </div>
        </div>
      )}

      {(bar.length > 0 || builds.length > 0) && (
        <div className="actions" data-testid="actions">
          {bar.map((a, i) => (
            <button key={i} className={`${a.type === "endTurn" ? "secondary small" : "small"}${a.type === "gather" || a.type === "city" ? " camp" : ""}`}
              onClick={() => onAction(a)}>
              {actionLabel(a, game)}
            </button>
          ))}
          {builds.length > 0 && !cityOpen && (
            <button className="small camp" onClick={() => setCityOpen(true)}>⌂ Stavět ({builds.length})</button>
          )}
        </div>
      )}
      {myTurn && dismisses.length > 0 && (
        <details className="dismiss">
          <summary className="muted small-text">Propustit oddíl</summary>
          <div className="row wrap">
            {dismisses.map((a, i) => <button key={i} className="secondary small" onClick={() => onAction(a)}>{actionLabel(a, game)}</button>)}
          </div>
        </details>
      )}
    </div>
  );
}
