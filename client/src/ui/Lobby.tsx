import { useState } from "react";
import {
  CODE_LENGTH, GAME_NAME, HERO_IDS, HEROES, MAX_PLAYERS, NAME_MAX, cleanName, isRoomCode, normalizeRoomCode, startProblem,
  type HeroId,
} from "@game/shared";
import type { LobbyView } from "../net.ts";

/** Úvodní obrazovka: přezdívka + založit hru / připojit se kódem. */
export function Menu(props: {
  initialName: string;
  initialCode: string;
  busy: boolean;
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

      {props.busy && <p className="wait">Připojuji…</p>}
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
      <div className="heroes">
        {HERO_IDS.map((id) => {
          const h = HEROES[id];
          const owner = ownerOf(id);
          const takenByOther = owner && owner.id !== view.me;
          return (
            <button key={id} type="button" disabled={!!takenByOther}
              className={`hero ${mine === id ? "picked" : ""}`}
              title={`${h.ability}: ${h.abilityText}`}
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

/** Hra začala – deska a figurky přijdou v dalších krocích (3.4, 5.x). */
export function GameStarted(props: { view: LobbyView; onLeave: () => void }) {
  const { view } = props;
  const onTurn = view.players.find((p) => p.id === view.turn);
  return (
    <div className="panel">
      <h1>Hra začala!</h1>
      <ul className="players">
        {view.players.map((p) => (
          <li key={p.id} className={p.id === view.me ? "me" : ""}>
            <span>{p.name}</span>
            <span className="muted">{HEROES[p.hero as HeroId]?.name}</span>
            {p.id === view.turn && <span className="badge you">na tahu</span>}
            {!p.connected && <span className="badge">odpojen</span>}
          </li>
        ))}
      </ul>
      <p className="hint center">
        {onTurn?.id === view.me ? "Začínáš ty." : `Začíná ${onTurn?.name ?? "?"}.`} Herní deska se ukáže v dalším kroku.
      </p>
      <button className="secondary" onClick={props.onLeave}>Odejít</button>
    </div>
  );
}
