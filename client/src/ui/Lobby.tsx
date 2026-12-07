import { useState } from "react";
import { CODE_LENGTH, GAME_NAME, MAX_PLAYERS, NAME_MAX, cleanName, isRoomCode, normalizeRoomCode } from "@game/shared";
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

/** Místnost před startem: kód pro kamarády a seznam hráčů. */
export function LobbyRoom(props: { view: LobbyView; onLeave: () => void }) {
  const { view } = props;
  const [copied, setCopied] = useState(false);
  const link = `${location.origin}${location.pathname}?kod=${view.code}`;
  const isHost = view.host === view.me;

  const copy = async () => {
    try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 1500); }
    catch { /* schránka nedostupná – odkaz je vidět i tak */ }
  };

  return (
    <div className="panel lobby">
      <p className="label">Kód hry</p>
      <p className="bigcode" data-testid="room-code">{view.code}</p>
      <button className="secondary" onClick={copy}>{copied ? "Zkopírováno ✓" : "Zkopírovat odkaz pro kamarády"}</button>

      <p className="label">Hráči {view.players.length}/{MAX_PLAYERS}</p>
      <ul className="players">
        {view.players.map((p) => (
          <li key={p.id} className={p.id === view.me ? "me" : ""}>
            {p.name}
            {p.id === view.host && <span className="badge">hostitel</span>}
            {p.id === view.me && <span className="badge you">ty</span>}
          </li>
        ))}
      </ul>

      <p className="hint">
        {isHost
          ? view.players.length < 2 ? "Pošli kamarádům kód. Hrát se dá ve 2–5." : "Výběr hrdinů a start hry přijde v dalším kroku."
          : "Čeká se, až hostitel spustí hru."}
      </p>
      <button className="secondary" onClick={props.onLeave}>Odejít</button>
    </div>
  );
}
