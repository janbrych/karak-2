import { useEffect, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { GAME_NAME } from "@game/shared";
import { HexPlatform } from "./scene/HexPlatform.tsx";
import { joinGame } from "./net.ts";

type Status = { kind: "wait" } | { kind: "ok"; players: string[] } | { kind: "err"; message: string };

export function App() {
  const [status, setStatus] = useState<Status>({ kind: "wait" });

  useEffect(() => {
    let room: Awaited<ReturnType<typeof joinGame>> | undefined;
    let cancelled = false;
    joinGame(`Tester ${Math.floor(Math.random() * 100)}`)
      .then((r) => {
        if (cancelled) { r.leave(); return; }
        room = r;
        const update = () => {
          const players: string[] = [];
          r.state.players?.forEach((p: { name: string }) => players.push(p.name));
          setStatus({ kind: "ok", players });
        };
        r.onStateChange(update);
        update();
      })
      .catch((e: unknown) => setStatus({ kind: "err", message: String((e as Error)?.message ?? e) }));
    return () => { cancelled = true; room?.leave(); };
  }, []);

  return (
    <>
      <Canvas shadows camera={{ position: [6, 7, 9], fov: 45 }}>
        <color attach="background" args={["#12160f"]} />
        <fog attach="fog" args={["#12160f", 14, 30]} />
        <hemisphereLight args={["#cfe8b0", "#1d2416", 0.6]} />
        <directionalLight position={[5, 10, 4]} intensity={1.6} castShadow shadow-mapSize={[2048, 2048]} />
        <HexPlatform />
        <OrbitControls enablePan={false} minDistance={6} maxDistance={20} maxPolarAngle={1.3} />
      </Canvas>
      <div className="hud">
        <h1>{GAME_NAME}</h1>
        {status.kind === "wait" && <p className="wait">Připojuji k serveru…</p>}
        {status.kind === "err" && <p className="err">Server nedostupný: {status.message}</p>}
        {status.kind === "ok" && (
          <>
            <p className="ok">Připojeno k serveru ✓</p>
            <p>V místnosti: {status.players.join(", ")}</p>
          </>
        )}
      </div>
    </>
  );
}
