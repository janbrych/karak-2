import { useCallback, useEffect, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import type { Room } from "@colyseus/sdk";
import { isRoomCode, normalizeRoomCode } from "@game/shared";
import { HexPlatform } from "./scene/HexPlatform.tsx";
import { createGame, errorText, gameView, joinByCode, lobbyView, send, type LobbyView } from "./net.ts";
import type { Action, PublicGame } from "@game/shared";
import { GameStarted, LobbyRoom, Menu } from "./ui/Lobby.tsx";

const NAME_KEY = "sezeru.name";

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
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const noticeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const enter = useCallback(async (connect: () => Promise<Room>, name: string, code?: string) => {
    setBusy(true);
    setError(null);
    localStorage.setItem(NAME_KEY, name);
    try {
      const room = await connect();
      roomRef.current = room;
      const update = () => { setView(lobbyView(room)); setGame(gameView(room)); };
      room.onStateChange(update);
      room.onMessage("legal", (acts: Action[]) => setLegal(acts));
      room.onMessage("events", () => { /* animace přijdou v 5.x; text je v logu stavu */ });
      // odmítnutá akce (např. hrdina je obsazený) – krátce ukázat
      room.onMessage("error", (m: { message: string }) => {
        setNotice(m.message);
        clearTimeout(noticeTimer.current);
        noticeTimer.current = setTimeout(() => setNotice(null), 3500);
      });
      room.onLeave((closeCode) => {
        roomRef.current = null;
        setView(null);
        setGame(null);
        setUrlCode(null);
        if (closeCode > 1000) setError("Spojení se serverem se přerušilo.");
      });
      update();
      setUrlCode(room.roomId);
    } catch (e) {
      setError(errorText(e, code));
    } finally {
      setBusy(false);
    }
  }, []);

  const leave = useCallback(() => { roomRef.current?.leave(); }, []);
  useEffect(() => () => { roomRef.current?.leave(); }, []);

  return (
    <>
      <Canvas shadows camera={{ position: [6, 7, 9], fov: 45 }}>
        <color attach="background" args={["#12160f"]} />
        <fog attach="fog" args={["#12160f", 14, 30]} />
        <hemisphereLight args={["#cfe8b0", "#1d2416", 0.6]} />
        <directionalLight position={[5, 10, 4]} intensity={1.6} castShadow shadow-mapSize={[2048, 2048]} />
        <HexPlatform />
        <OrbitControls enablePan={false} minDistance={6} maxDistance={20} maxPolarAngle={1.3} autoRotate={!view} autoRotateSpeed={0.4} />
      </Canvas>
      <div className="overlay">
        {view?.phase === "lobby" && (
          <LobbyRoom view={view} notice={notice} onLeave={leave}
            onPick={(hero) => roomRef.current && send.pickHero(roomRef.current, hero)}
            onStart={() => roomRef.current && send.start(roomRef.current)} />
        )}
        {view && view.phase !== "lobby" && game && <GameStarted view={view} game={game} legal={legal} notice={notice} onLeave={leave}
          onAction={(a) => roomRef.current && send.action(roomRef.current, a)} />}
        {!view && (
          <Menu
            initialName={localStorage.getItem(NAME_KEY) ?? ""}
            initialCode={codeFromUrl()}
            busy={busy}
            error={error}
            onCreate={(name) => enter(() => createGame(name), name)}
            onJoin={(code, name) => enter(() => joinByCode(code, name), name, code)}
          />
        )}
      </div>
    </>
  );
}
