import { useState } from "react";
import {
  CODE_LENGTH, GAME_NAME, HERO_IDS, HEROES, MAX_PLAYERS, NAME_MAX, cleanName, isRoomCode, normalizeRoomCode, startProblem,
  RULES, type Action, type HeroId, type PublicGame,
} from "@game/shared";
import { actionLabel, eventText } from "./text.ts";
import type { LobbyView } from "../net.ts";

/** Úvodní obrazovka: přezdívka + založit hru / připojit se kódem. */
export function Menu(props: {
  initialName: string;
  initialCode: string;
  busy: boolean;
  busyText?: string;
  error: string | null;
  onCreate: (name: string) => void;
  onJoin: (code: string, name: string) => void;
}) {
  const [name, setName] = useState(props.initialName);
  const [code, setCode] = useState(props.initialCode);
  const nameOk = cleanName(name) !== "";
  const codeOk = isRoomCode(code);

  const join = () => { if (nameOk && codeOk && !props.busy) props.onJoin(code, cleanName(name)); };
  const create = () => { if (nameOk && !props.busy) props.onCreate(cleanName(name)); };
  // přišel přes odkaz s kódem → hlavní akce je připojit se, ne zakládat
  const invited = props.initialCode !== "";

  const joinRow = (
    <div className="row">
      <input className="code" value={code} placeholder="KÓD" maxLength={CODE_LENGTH + 2} aria-label="Kód místnosti"
        onChange={(e) => setCode(normalizeRoomCode(e.target.value))} />
      <button type="submit" className={invited ? "" : "secondary"} disabled={!nameOk || !codeOk || props.busy}>Připojit</button>
    </div>
  );
  const createButton = (
    <button type="button" className={invited ? "secondary" : ""} disabled={!nameOk || props.busy} onClick={create}>
      Založit novou hru
    </button>
  );

  return (
    // Enter kdekoli: s platným kódem se připojí, jinak založí hru
    <form className="panel menu" onSubmit={(e) => { e.preventDefault(); if (codeOk) join(); else create(); }}>
      <h1>{GAME_NAME}</h1>
      <label>
        Přezdívka
        <input value={name} maxLength={NAME_MAX} autoFocus placeholder="např. Houbař"
          onChange={(e) => setName(e.target.value)} />
      </label>

      {invited ? (
        <>
          <div className="divider">připoj se ke hře kamaráda</div>
          {joinRow}
          <div className="divider">nebo</div>
          {createButton}
        </>
      ) : (
        <>
          {createButton}
          <div className="divider">nebo se připoj ke kamarádovi</div>
          {joinRow}
        </>
      )}

      {props.busy && <p className="wait">{props.busyText ?? "Připojuji…"}</p>}
      {props.error && <p className="err">{props.error}</p>}
    </form>
  );
}

/** Místnost před startem: kód pro kamarády, hráči, výběr hrdinů, start. */
export function LobbyRoom(props: {
  view: LobbyView;
  notice: string | null;
  onPick: (hero: HeroId | "") => void;
  onStart: () => void;
  onLeave: () => void;
  /** Najetí na hrdinu → zvýraznit ho ve 3D scéně. */
  onPreview?: (hero: HeroId | null) => void;
}) {
  const { view } = props;
  const [copied, setCopied] = useState(false);
  const link = `${location.origin}${location.pathname}?kod=${view.code}`;
  const isHost = view.host === view.me;
  const mine = view.players.find((p) => p.id === view.me)?.hero ?? "";
  const ownerOf = (hero: HeroId) => view.players.find((p) => p.hero === hero);
  const problem = startProblem(view.players);

  const copy = async () => {
    try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 1500); }
    catch { /* schránka nedostupná – kód je vidět i tak */ }
  };

  return (
    <div className="panel lobby">
      <div className="lobby-head">
        <div>
          <p className="label">Kód hry</p>
          <p className="bigcode" data-testid="room-code">{view.code}</p>
        </div>
        <button className="secondary small" onClick={copy}>{copied ? "Zkopírováno ✓" : "Kopírovat odkaz"}</button>
      </div>

      <p className="label">Hráči {view.players.length}/{MAX_PLAYERS}</p>
      <ul className="players">
        {view.players.map((p) => (
          <li key={p.id} className={p.id === view.me ? "me" : ""}>
            <span>{p.name}</span>
            <span className="muted">{p.hero ? HEROES[p.hero as HeroId].name : "vybírá…"}</span>
            {p.id === view.host && <span className="badge">hostitel</span>}
            {p.id === view.me && <span className="badge you">ty</span>}
          </li>
        ))}
      </ul>

      <p className="label">Vyber si hrdinu</p>
      <div className="heroes" onMouseLeave={() => props.onPreview?.(null)}>
        {HERO_IDS.map((id) => {
          const h = HEROES[id];
          const owner = ownerOf(id);
          const takenByOther = owner && owner.id !== view.me;
          return (
            <button key={id} type="button" disabled={!!takenByOther}
              className={`hero ${mine === id ? "picked" : ""}`}
              title={`${h.ability}: ${h.abilityText}`}
              onMouseEnter={() => props.onPreview?.(id)} onFocus={() => props.onPreview?.(id)}
              onBlur={() => props.onPreview?.(null)}
              onClick={() => props.onPick(mine === id ? "" : id)}>
              <span className="hero-name">{h.name} <span className="hero-hp">{h.hp} ❤</span></span>
              <span className="hero-title">{h.title}</span>
              {takenByOther
                ? <span className="hero-owner">má {owner.name}</span>
                : <span className="hero-ability">{h.ability}</span>}
            </button>
          );
        })}
      </div>
      {mine && (
        <p className="hint"><b>{HEROES[mine as HeroId].ability}:</b> {HEROES[mine as HeroId].abilityText}</p>
      )}

      {props.notice && <p className="err">{props.notice}</p>}

      {isHost ? (
        <>
          <button disabled={!!problem} onClick={props.onStart}>Spustit hru</button>
          {problem && <p className="hint center">{view.players.length < 2 ? "Pošli kamarádům kód. " : ""}{problem}</p>}
        </>
      ) : (
        <p className="hint center">{problem ?? "Všichni mají hrdinu."} Hru spustí hostitel.</p>
      )}
      <button className="secondary" onClick={props.onLeave}>Odejít</button>
    </div>
  );
}

/** Rozehraná hra – přehled stavu a dočasný textový panel akcí (3D deska a ovládání přijdou v 5.x). */
export function GameStarted(props: {
  view: LobbyView; game: PublicGame; legal: Action[]; notice: string | null;
  onAction: (a: Action) => void; onLeave: () => void;
  follow: boolean; onFollow: () => void;
}) {
  const { view, game, legal } = props;
  const turn = game.turn;
  const onTurn = turn ? game.players[turn.player] : null;
  return (
    <div className="panel game-hud">
      <div className="stats">
        <span>Kolo <b>{game.round}</b></span>
        <span>Sporoměr <b>{game.spore}/{RULES.sporeMax}</b></span>
        <span>Dlaždic <b>{Object.keys(game.board).length}</b> (+{game.deckLeft})</span>
      </div>
      <ul className="players">
        {game.order.map((id) => {
          const p = game.players[id];
          return (
            <li key={id} className={id === view.me ? "me" : ""}>
              <span>{p.name}</span>
              <span className="muted">{p.hero ? HEROES[p.hero].name : ""}</span>
              <span className="hp">{"❤".repeat(Math.max(0, p.hp))}<span className="lost">{"❤".repeat(Math.max(0, p.maxHp - p.hp))}</span></span>
              {turn?.player === id && <span className="badge you">na tahu · {turn.ab} AB</span>}
              {!p.connected && <span className="badge">odpojen</span>}
            </li>
          );
        })}
      </ul>
      {game.phase === "ended" ? (
        <p className="hint center"><b>{game.log.length ? eventText(game.log[game.log.length - 1], game) : "Konec hry."}</b></p>
      ) : (
        <p className="hint center">{onTurn ? (turn!.player === view.me ? "Jsi na tahu." : `Na tahu je ${onTurn.name}.`) : ""}</p>
      )}
      {legal.length > 0 && (
        <div className="actions" data-testid="actions">
          {legal.map((a, i) => (
            <button key={i} className={a.type === "endTurn" ? "secondary small" : "small"} onClick={() => props.onAction(a)}>
              {actionLabel(a, game)}
            </button>
          ))}
        </div>
      )}
      {props.notice && <p className="err">{props.notice}</p>}
      <ol className="log" data-testid="log">
        {game.log.slice(-8).reverse().map((e, i) => <li key={game.log.length - i}>{eventText(e, game)}</li>)}
      </ol>
      {!props.follow && <button className="secondary small" onClick={props.onFollow}>📷 Sledovat tah</button>}
      <button className="secondary" onClick={props.onLeave}>Odejít</button>
    </div>
  );
}
