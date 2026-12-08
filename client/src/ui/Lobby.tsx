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
  busyText?: string;
  error: string | null;
  onCreate: (name: string) => void;
  onJoin: (code: string, name: string) => void;
  /** Hrát sám proti `bots` počítačovým hráčům. */
  onSolo: (name: string, bots: number) => void;
}) {
  const [name, setName] = useState(props.initialName);
  const [bots, setBots] = useState(2);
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

  const soloRow = (
    <div className="row solo-row">
      <button type="button" className="secondary" disabled={!nameOk || props.busy}
        onClick={() => props.onSolo(cleanName(name), bots)}>🤖 Hrát sám</button>
      <select value={bots} aria-label="Počet počítačových soupeřů" onChange={(e) => setBots(Number(e.target.value))}>
        {Array.from({ length: MAX_PLAYERS - 1 }, (_, i) => i + 1).map((n) => (
          <option key={n} value={n}>{n === 1 ? "1 soupeř" : `${n} soupeři`}</option>
        ))}
      </select>
    </div>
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
          <div className="divider">nebo si zahraj sám</div>
          {soloRow}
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
  /** Hostitel přidá / odebere počítačového hráče (vylepšení 8). */
  onAddBot?: () => void;
  onRemoveBot?: (id: string) => void;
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
      {view.solo ? (
        <div className="lobby-head">
          <div>
            <p className="label">Hra sám proti počítači</p>
            <p className="hint">Vyber si hrdinu a spusť hru. Kamarádi se sem nepřipojí.</p>
          </div>
        </div>
      ) : (
        <div className="lobby-head">
          <div>
            <p className="label">Kód hry</p>
            <p className="bigcode" data-testid="room-code">{view.code}</p>
          </div>
          <button className="secondary small" onClick={copy}>{copied ? "Zkopírováno ✓" : "Kopírovat odkaz"}</button>
        </div>
      )}

      <p className="label">Hráči {view.players.length}/{MAX_PLAYERS}</p>
      <ul className="players">
        {view.players.map((p) => (
          <li key={p.id} className={p.id === view.me ? "me" : ""}>
            <span>{p.bot && "🤖 "}{p.name}</span>
            <span className="muted">{p.hero ? HEROES[p.hero as HeroId].name : "vybírá…"}</span>
            {p.id === view.host && <span className="badge">hostitel</span>}
            {p.id === view.me && <span className="badge you">ty</span>}
            {p.bot && isHost && (
              <button className="secondary small remove-bot" title="Odebrat počítač" onClick={() => props.onRemoveBot?.(p.id)}>✕</button>
            )}
          </li>
        ))}
      </ul>
      {isHost && view.players.length < MAX_PLAYERS && (
        <button className="secondary small add-bot" onClick={props.onAddBot}>🤖 Přidat počítačového hráče</button>
      )}

      <p className="label">Vyber si hrdinu</p>
      <div className="heroes" onMouseLeave={() => props.onPreview?.(null)}>
        {HERO_IDS.map((id) => {
          const h = HEROES[id];
          const owner = ownerOf(id);
          // hrdinu počítače si člověk může vzít (počítač si vybere jiného)
          const takenByOther = owner && owner.id !== view.me && !owner.bot;
          return (
            <button key={id} type="button" disabled={!!takenByOther}
              className={`hero ${mine === id ? "picked" : ""}`}
              title={`${h.ability}: ${h.abilityText}`}
              onMouseEnter={() => props.onPreview?.(id)} onFocus={() => props.onPreview?.(id)}
              onBlur={() => props.onPreview?.(null)}
              onClick={() => props.onPick(mine === id ? "" : id)}>
              <span className="hero-name">{h.name} <span className="hero-hp">{h.hp} ❤</span></span>
              <span className="hero-title">{h.title}</span>
              {owner && owner.id !== view.me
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
          {problem && <p className="hint center">{view.players.length < 2 ? "Pošli kamarádům kód, nebo přidej počítač. " : ""}{problem}</p>}
        </>
      ) : (
        <p className="hint center">{problem ?? "Všichni mají hrdinu."} Hru spustí hostitel.</p>
      )}
      <button className="secondary" onClick={props.onLeave}>Odejít</button>
    </div>
  );
}
