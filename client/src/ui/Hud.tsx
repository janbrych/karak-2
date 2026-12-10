/**
 * HUD rozehrané hry: kolo, dílky, královna, hráči (portrét, životy, sláva, body, suroviny, oddíly),
 * čí je tah a log událostí. Karta hrdiny je v `HeroCard.tsx`.
 */
import { useEffect, useRef, useState } from "react";
import { HEROES, RESOURCES, RES_IDS, RULES, UNITS, BUILDINGS, fame, type Action, type GameEvent, type PlayerState, type PublicGame } from "@game/shared";
import { eventText } from "./text.ts";
import { tipFor } from "./tips.ts";
import type { LobbyView } from "../net.ts";

export const portrait = (id: string) => `${import.meta.env.BASE_URL}portraits/${id}.jpg`;

/** Značka události v logu: znak + barva (třída). */
const EVENT_MARK: Record<GameEvent["type"], [string, string]> = {
  turnStart: ["▸", "turn"], move: ["·", "move"], explore: ["⬡", "explore"], armies: ["!", "danger"],
  combat: ["⚔", "combat"], loot: ["◆", "item"], guardDown: ["♛", "combat"], damage: ["−", "danger"], heal: ["+", "heal"],
  out: ["✝", "danger"], wake: ["+", "heal"], gather: ["⛏", "item"], city: ["⌂", "item"], build: ["⌂", "item"],
  train: ["⚑", "heal"], dismiss: ["✕", "move"], item: ["◆", "item"], steal: ["🖐", "poison"], plague: ["☠", "poison"],
  cure: ["✚", "heal"], gameOver: ["★", "turn"],
};

export function Hud(props: {
  view: LobbyView; game: PublicGame; notice: string | null; legal: Action[];
  onLeave: () => void; follow: boolean; onFollow: () => void; onOverview: () => void;
}) {
  const { view, game } = props;
  const turn = game.turn;
  const onTurn = turn ? game.players[turn.player] : null;
  const mine = turn?.player === view.me;
  const [logOpen, setLogOpen] = useState(() => window.innerWidth > 760); // na mobilu je log sbalený

  return (
    <div className="panel game-hud">
      <div className="stats">
        <span>Kolo <b>{game.round}</b><span className="muted">/{RULES.maxRounds}</span></span>
        <span title="Dílky na desce (+ zbývá úroveň I / II)">⬡ <b>{Object.keys(game.board).length}</b> <span className="muted">+{game.deck1}/{game.deck2}</span></span>
        <span title={game.queen.pos ? "Síla Houbové královny (10 + stráže)" : "Královna je zatím schovaná v balíčku II"}>
          ♛ <b>{game.queen.pos ? RULES.queen.base + game.queen.guards : "?"}</b>
        </span>
      </div>

      <ul className="players hud-players">
        {game.order.map((id) => <PlayerRow key={id} p={game.players[id]} plague={game.plague === id} bot={!!view.players.find((v) => v.id === id)?.bot} me={id === view.me} turn={turn?.player === id ? turn.actions : null} />)}
      </ul>

      {game.phase !== "ended" && (
        <p className={`turn-line${mine ? " mine" : ""}`}>
          {onTurn ? (mine ? "Jsi na tahu." : `Na tahu je ${onTurn.name}.`) : ""}
        </p>
      )}
      {view.autopilot.for && game.phase === "playing" && (
        <AutopilotNote key={view.autopilot.seq} name={game.players[view.autopilot.for]?.name ?? "?"} ms={view.autopilot.ms} />
      )}
      {props.notice && <p className="err">{props.notice}</p>}
      {(() => { const tip = tipFor(game, view.me, props.legal); return tip && <p className="tip">💡 {tip}</p>; })()}

      <button className="log-toggle" onClick={() => setLogOpen((o) => !o)} aria-expanded={logOpen}>
        Události {logOpen ? "▾" : "▸"}
      </button>
      {logOpen && (
        <ol className="log" data-testid="log">
          {game.log.slice(-12).reverse().map((e, i) => {
            const [mark, cls] = EVENT_MARK[e.type];
            return <li key={game.log.length - i} className={`ev-${cls}`}><span className="ev-mark">{mark}</span>{eventText(e, game)}</li>;
          })}
        </ol>
      )}
      <div className="row">
        {!props.follow && <button className="secondary small grow" title="Mezerník" onClick={props.onFollow}>📷 Sledovat tah</button>}
        <button className="secondary small grow" title="Kamera ukáže všechny dílky (H)" onClick={props.onOverview}>🗺 Celá deska</button>
        <button className="secondary small grow" onClick={props.onLeave}>Odejít</button>
      </div>
      <TurnToast show={mine && game.phase === "playing"} round={game.round} />
    </div>
  );
}

function PlayerRow({ p, me, bot, turn, plague }: { p: PlayerState; me: boolean; bot: boolean; turn: number | null; plague: boolean }) {
  const hero = p.hero ? HEROES[p.hero] : null;
  return (
    <li className={`${me ? "me" : ""}${turn !== null ? " on-turn" : ""}`}>
      {p.hero && <img className="portrait" src={portrait(p.hero)} alt="" />}
      <div className="pl-main">
        <div className="pl-top">
          <span className="pl-name">{bot && <span title="Počítačový hráč">🤖 </span>}{p.name}</span>
          <span className="muted">{hero?.name}</span>
          <span className="fame" title="Sláva (limit oddílů)">★ {fame(p)}</span>
          <span className="vp" title="Vítězné body">🔶 {String(p.vp).replace(".", ",")}</span>
        </div>
        <div className="pl-bottom">
          <span className="hp" title={`Životy ${p.hp}/${RULES.hp}`}>
            {"❤".repeat(Math.max(0, p.hp))}<span className="lost">{"❤".repeat(Math.max(0, RULES.hp - p.hp))}</span>
          </span>
          {p.out && <span className="tag">v bezvědomí</span>}
          {plague && <span className="tag poison" title="Město má mor – nejde najímat">☠ mor</span>}
          <CampTags p={p} />
          {!p.connected && <span className="tag">odpojen</span>}
          {turn !== null && (
            <span className="ab" title={`Zbývá akcí: ${turn}`}>
              {Array.from({ length: Math.max(turn, 0) }, (_, i) => <i key={i} />)}
            </span>
          )}
        </div>
      </div>
    </li>
  );
}

/** Suroviny, oddíly a město hráče – malé značky v řádku hráče. */
export function CampTags({ p }: { p: PlayerState }) {
  const res = RES_IDS.filter((r) => p.res[r] > 0);
  return (
    <>
      {res.map((r) => <span key={r} className="tag res" title={RESOURCES[r].name}>{RESOURCES[r].icon}{p.res[r]}</span>)}
      {p.units.length > 0 && (
        <span className="tag army" title={`Oddíly: ${p.units.map((u) => UNITS[u].name).join(", ")}`}>
          ⚑ {p.units.map((u) => UNITS[u].icon).join("")}
        </span>
      )}
      {p.city && (
        <span className="tag built" title={`Město${p.built.length ? ": " + p.built.map((b) => BUILDINGS[b].name).join(", ") : ""}`}>
          🏰{p.built.map((b) => BUILDINGS[b].icon).join("")}
        </span>
      )}
    </>
  );
}

/** Odpojený hráč je na řadě – za kolik sekund za něj zahraje počítač (vylepšení 9). */
function AutopilotNote({ name, ms }: { name: string; ms: number }) {
  const [start] = useState(() => Date.now());
  const [now, setNow] = useState(start);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, []);
  const left = Math.max(0, Math.ceil((ms - (now - start)) / 1000));
  return (
    <p className="autopilot" role="status">
      ⏳ <b>{name}</b>: spojení spadlo – {left > 0 ? <>tah odehraje počítač za <b>{left} s</b></> : <>tah hraje počítač…</>}
    </p>
  );
}

/** Krátké „Tvůj tah!“ uprostřed obrazovky, když na mě přijde řada. */
function TurnToast({ show, round }: { show: boolean; round: number }) {
  const [visible, setVisible] = useState(false);
  const was = useRef(show);
  useEffect(() => {
    if (show && !was.current) {
      setVisible(true);
      const t = setTimeout(() => setVisible(false), 1600);
      was.current = show;
      return () => clearTimeout(t);
    }
    was.current = show;
  }, [show, round]);
  return visible ? <div className="turn-toast">Tvůj tah!</div> : null;
}

/** Akce, které se dělají jinde než v panelu (klikem na desku, v náhledu dlaždice). */
export const BOARD_ACTION = (a: Action) => a.type === "move" || a.type === "explore" || a.type === "rotateTile";
