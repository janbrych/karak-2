/**
 * Galerie 3D modelů (`?galerie`) – prohlížení figurek, příšer a rekvizit z Blenderu
 * na dlaždici ve stylu hry. Slouží ke schválení stylu a ke kontrole modelů.
 */
import { Suspense, useEffect, useState } from "react";
import { OrbitControls } from "@react-three/drei";
import { GameCanvas } from "../scene/GameCanvas.tsx";
import { Tile } from "../scene/Tile.tsx";
import { FLOOR_Y } from "../scene/tileLayout.ts";
import { maskOf } from "@game/shared";
import { LOOPING, Model, type Clip } from "../scene/Model.tsx";
import { useGLTF } from "@react-three/drei";
import { modelUrl } from "../scene/Model.tsx";

export function Gallery() {
  const [ids, setIds] = useState<string[]>([]);
  const [current, setCurrent] = useState<string>(new URLSearchParams(location.search).get("model") ?? "");
  const [clip, setClip] = useState<Clip | undefined>();
  const [clips, setClips] = useState<Clip[]>([]);
  const [dissolve, setDissolve] = useState(false);

  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}models/index.json`)
      .then((r) => r.json() as Promise<string[]>)
      .then((list) => {
        const shown = list.filter((id) => !id.startsWith("test_"));
        setIds(shown);
        setCurrent((c) => c || shown[0] || "");
      });
  }, []);

  return (
    <>
      <GameCanvas camera={{ position: [2.6, 2.2, 4.2], fov: 40 }}>
        <Tile def="chodba" openings={maskOf([0, 3])} seed="galerie" />
        <Suspense fallback={null}>
          {current && <Model key={`${current}-${String(dissolve)}`} id={current} position={[0, FLOOR_Y, 0]} animation={clip}
            dissolve={dissolve} onDissolved={() => setTimeout(() => setDissolve(false), 900)}
            onFinished={(c) => c !== "death" && c !== "open" && setClip("idle")} />}
          {current && <ClipList id={current} onClips={(list) => {
            setClips(list);
            setClip(list.includes("idle") ? "idle" : undefined);
          }} />}
        </Suspense>
        <OrbitControls target={[0, 0.9, 0]} minDistance={1.5} maxDistance={12} maxPolarAngle={1.45} />
      </GameCanvas>
      <div className="panel gallery">
        <h1>Galerie modelů</h1>
        <div className="actions">
          {ids.map((id) => (
            <button key={id} className={id === current ? "small" : "secondary small"} onClick={() => {
              setCurrent(id);
              const url = new URL(location.href);
              url.searchParams.set("model", id);
              history.replaceState(null, "", url);
            }}>{id}</button>
          ))}
        </div>
        {clips.length > 0 && (
          <div className="actions">
            {clips.map((c) => (
              <button key={c} className={c === clip ? "small" : "secondary small"}
                onClick={() => { setClip(undefined); requestAnimationFrame(() => setClip(c)); }}>
                {c}{LOOPING.has(c) ? " ↻" : ""}
              </button>
            ))}
            <button className="secondary small" disabled={dissolve} onClick={() => setDissolve(true)}>rozpad</button>
          </div>
        )}
        <p className="hint">Táhni myší pro otočení, kolečkem přiblížíš.</p>
      </div>
    </>
  );
}

/** Zjistí, jaké animace model má (tlačítka v galerii). */
function ClipList({ id, onClips }: { id: string; onClips: (clips: Clip[]) => void }) {
  const { animations } = useGLTF(modelUrl(id));
  useEffect(() => onClips(animations.map((a) => a.name as Clip)), [animations]); // eslint-disable-line
  return null;
}
