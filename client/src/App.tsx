import { useCallback, useEffect, useRef, useState } from "react";
import { OrbitControls } from "@react-three/drei";
import type { Room } from "@colyseus/sdk";
import { isRoomCode, normalizeRoomCode } from "@game/shared";
import { GameCanvas } from "./scene/GameCanvas.tsx";
import { MenuScene } from "./scene/MenuScene.tsx";
import { ViewShift } from "./scene/ViewShift.tsx";
import { ignoreKey, keyCommand } from "./ui/keys.ts";
import { useUiPrefs } from "./prefs.ts";
import { GameScene } from "./scene/board/GameScene.tsx";
import type { EventBatch } from "./scene/board/Board.tsx";
import {
  clearTicket, createGame, createSolo, errorText, gameView, joinByCode, loadTicket, lobbyView, reconnect, saveTicket, send, type LobbyView,
} from "./net.ts";
import type { Action, GameEvent, HeroId, PublicGame } from "@game/shared";
import { LobbyRoom, Menu } from "./ui/Lobby.tsx";
import { Hud } from "./ui/Hud.tsx";
import { Piles } from "./ui/Piles.tsx";
import { HeroCard } from "./ui/HeroCard.tsx";
import { CombatPanel } from "./ui/CombatPanel.tsx";
import { EndScreen } from "./ui/EndScreen.tsx";
import { SoundToggle } from "./ui/SoundToggle.tsx";
import { EmoteBar, emoteSound, type EmoteShow } from "./ui/Emotes.tsx";
import { Loading } from "./ui/Loading.tsx";
import { play } from "./audio/sound.ts";
import { soundsFor } from "./audio/cues.ts";

const NAME_KEY = "sezeru.name";
/** Šířka panelu vpravo i s okrajem (px) – o polovinu se posune obraz, aby Brána byla ve volné ploše. */
const MENU_INSET = 392, LOBBY_INSET = 472;

/** Kód z odkazu `?kod=K7QX`. */
function codeFromUrl(): string {
  const c = normalizeRoomCode(new URLSearchParams(location.search).get("kod") ?? "");
  return isRoomCode(c) ? c : "";
}

function setUrlCode(code: string | null) {
  const url = new URL(location.href);
  if (code) url.searchParams.set("kod", code); else url.searchParams.delete("kod");
  history.replaceState(null, "", url);
}

export function App() {
  const roomRef = useRef<Room | null>(null);
  const [view, setView] = useState<LobbyView | null>(null);
  const [game, setGame] = useState<PublicGame | null>(null);
  const [legal, setLegal] = useState<Action[]>([]);
  const [events, setEvents] = useState<EventBatch | undefined>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const noticeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const [connection, setConnection] = useState<"ok" | "lost">("ok");
  /** Kamera sleduje dění; vypne se, když hráč sám posune pohled, zapne se na dalším tahu. */
  const [follow, setFollow] = useState(true);
  const [preview, setPreview] = useState<HeroId | null>(null);
  const [emote, setEmote] = useState<EmoteShow | undefined>(); // poslední reakce (vylepšení 6) // hrdina pod myší v lobby → zvýraznit ve scéně
  const { calm } = useUiPrefs();
  const [overview, setOverview] = useState(0); // počítadlo „Celá deska“ (vylepšení 7)
  const showAll = useCallback(() => { setFollow(false); setOverview((n) => n + 1); }, []);
  const turnPlayer = game?.turn?.player;
  useEffect(() => setFollow(true), [turnPlayer]);
  /** Hráč odešel sám (tlačítko Odejít) – nehlásit to jako výpadek. */
  const leavingRef = useRef(false);

  /** Napojí UI na místnost (po vstupu i po návratu). */
  const attach = useCallback((room: Room) => {
    roomRef.current = room;
    saveTicket(room);
    const update = () => {
      const g = gameView(room);
      setView(lobbyView(room));
      setGame(g);
      if (import.meta.env.DEV) (window as unknown as { __game: unknown }).__game = g; // ladění v prohlížeči
    };
    room.onStateChange(update);
    room.onMessage("legal", (acts: Action[]) => setLegal(acts));
    // události k animaci (souboj, pád…); text je v logu stavu
    room.onMessage("events", (list: GameEvent[]) => setEvents((b) => ({ n: (b?.n ?? 0) + 1, list })));
    room.onMessage("emote", (m: { player: string; emoji: EmoteShow["emoji"] }) => {
      setEmote((e) => ({ n: (e?.n ?? 0) + 1, ...m }));
      emoteSound();
    });
    // odmítnutá akce (např. hrdina je obsazený) – krátce ukázat
    room.onMessage("error", (m: { message: string }) => {
      setNotice(m.message);
      clearTimeout(noticeTimer.current);
      noticeTimer.current = setTimeout(() => setNotice(null), 3500);
    });
    // výpadek: SDK se samo zkouší připojit znovu
    room.onDrop(() => setConnection("lost"));
    room.onReconnect(() => { setConnection("ok"); saveTicket(room); });
    room.onLeave((closeCode) => {
      roomRef.current = null;
      clearTicket();
      setView(null);
      setGame(null);
      setLegal([]);
      setConnection("ok");
      setUrlCode(null);
      if (closeCode > 1000 && !leavingRef.current) setError("Spojení se serverem se přerušilo.");
      leavingRef.current = false;
    });
    update();
    setUrlCode(room.roomId);
  }, []);

  const enter = useCallback(async (connect: () => Promise<Room>, name: string, code?: string) => {
    setBusy(true);
    setError(null);
    localStorage.setItem(NAME_KEY, name);
    try {
      attach(await connect());
    } catch (e) {
      setError(errorText(e, code));
    } finally {
      setBusy(false);
    }
  }, [attach]);

  // po obnovení stránky: zkusit se vrátit do rozehrané hry
  const triedTicket = useRef(false);
  useEffect(() => {
    const ticket = loadTicket();
    if (!ticket || triedTicket.current) return; // StrictMode volá efekt dvakrát
    triedTicket.current = true;
    setBusy(true);
    reconnect(ticket.token)
      .then(attach)
      .catch(() => clearTicket())
      .finally(() => setBusy(false));
  }, [attach]);

  // ladění (jen vývojová verze): automatický test celé hry v prohlížeči může hrát za mě
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const w = window as unknown as { __legal: Action[]; __send: (a: Action) => void; __autoplay?: boolean };
    w.__legal = legal;
    w.__send = (a) => roomRef.current && send.action(roomRef.current, a);
    // `window.__autoplay = true` → hraje za mě náhodné povolené tahy (test celé hry v prohlížeči, krok 6.2)
    if (w.__autoplay && legal.length) {
      const play = legal.filter((a) => a.type !== "endTurn" && a.type !== "drop" && a.type !== "rest");
      const pool = play.length && Math.random() < 0.8 ? play : legal;
      w.__send(pool[Math.floor(Math.random() * pool.length)]);
    }
  }, [legal]);

  // zvuky k událostem ze serveru
  const meRef = useRef("");
  meRef.current = view?.me ?? "";
  useEffect(() => {
    if (events) for (const [sfx, delay] of soundsFor(events.list, meRef.current)) play(sfx, delay);
  }, [events]);

  // klávesové zkratky ve hře (vylepšení 7)
  const legalRef = useRef(legal);
  legalRef.current = legal;
  const inGame = !!game;
  useEffect(() => {
    if (!inGame) return;
    const onKey = (e: KeyboardEvent) => {
      if (ignoreKey(e)) return;
      const cmd = keyCommand(e.key, legalRef.current);
      if (!cmd) return;
      e.preventDefault(); // mezerník by jinak „klikl“ na tlačítko s fokusem
      if (cmd.kind === "follow") setFollow(true);
      else if (cmd.kind === "overview") showAll();
      else if (roomRef.current) send.action(roomRef.current, cmd.action);
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [inGame, showAll]);

  const leave = useCallback(() => {
    const inGame = roomRef.current && (roomRef.current.state as { phase?: string }).phase === "playing";
    if (inGame && !confirm("Opravdu opustit rozehranou hru? Tahy za tebe pak bude hrát počítač.")) return;
    leavingRef.current = true;
    roomRef.current?.leave();
  }, []);

  return (
    <>
      <GameCanvas camera={{ position: [5.5, 6.5, 8] }} dust>
        {game && view ? (
          <GameScene game={game} me={view.me} events={events} legal={legal} emote={emote}
            onAction={(a) => roomRef.current && send.action(roomRef.current, a)} follow={follow} onPanned={() => setFollow(false)} overview={overview} />
        ) : (
          <>
            <MenuScene highlight={view ? preview : null} heroes={view ? view.players.filter((p) => p.hero).map((p) => ({
              id: p.hero as HeroId, label: p.name, mine: p.id === view.me, emote: emote?.player === p.id ? emote : undefined,
            })) : undefined} />
            <ViewShift px={-(view ? LOBBY_INSET : MENU_INSET) / 2} pyNarrow={view ? 220 : 150} />
            <OrbitControls enablePan={false} minDistance={5} maxDistance={22} maxPolarAngle={1.3} target={[0, 2.6, 0]}
              autoRotate={!calm} autoRotateSpeed={0.35} />
          </>
        )}
      </GameCanvas>
      {connection === "lost" && <div className="banner">Spojení spadlo – obnovuji…</div>}
      <SoundToggle />
      {view && <EmoteBar onEmote={(e) => roomRef.current && send.emote(roomRef.current, e)} />}
      <Loading />
      <div className={`overlay${game ? "" : " side"}`}>
        {view?.phase === "lobby" && (
          <LobbyRoom view={view} notice={notice} onLeave={leave} onPreview={setPreview}
            onAddBot={() => roomRef.current && send.addBot(roomRef.current)}
            onRemoveBot={(id) => roomRef.current && send.removeBot(roomRef.current, id)}
            onPick={(hero) => roomRef.current && send.pickHero(roomRef.current, hero)}
            onStart={() => roomRef.current && send.start(roomRef.current)} />
        )}
        {view && view.phase !== "lobby" && game && (
          <>
            <Hud view={view} game={game} legal={legal} notice={notice} onLeave={leave} follow={follow} onFollow={() => setFollow(true)} onOverview={showAll} />
            <HeroCard game={game} me={view.me} legal={legal} onAction={(a) => roomRef.current && send.action(roomRef.current, a)} />
            <Piles game={game} me={view.me} legal={legal} onAction={(a) => roomRef.current && send.action(roomRef.current, a)} />
            <CombatPanel game={game} me={view.me} legal={legal} events={events}
              onAction={(a) => roomRef.current && send.action(roomRef.current, a)} />
            {game.phase === "ended" && <EndScreen game={game} me={view.me} onLeave={leave} />}
          </>
        )}
        {!view && (
          <Menu
            initialName={localStorage.getItem(NAME_KEY) ?? ""}
            initialCode={codeFromUrl()}
            busy={busy}
            busyText={loadTicket() ? "Vracím se do hry…" : undefined}
            error={error}
            onCreate={(name) => enter(() => createGame(name), name)}
            onJoin={(code, name) => enter(() => joinByCode(code, name), name, code)}
            onSolo={(name, bots) => enter(() => createSolo(name, bots), name)}
          />
        )}
      </div>
    </>
  );
}
