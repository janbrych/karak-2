/**
 * Galerie 3D modelů (`?galerie`) – prohlížení figurek, příšer a rekvizit z Blenderu
 * na dlaždici ve stylu hry. Slouží ke schválení stylu a ke kontrole modelů.
 */
import { Suspense, useEffect, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { Atmosphere } from "../scene/Lights.tsx";
import { Bloom, EFFECTS_ON } from "../scene/effects/Bloom.tsx";
import { HexPlatform } from "../scene/HexPlatform.tsx";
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
      <Canvas shadows camera={{ position: [2.6, 2.4, 4.2], fov: 40 }}>
        <Atmosphere />
        {EFFECTS_ON && <Bloom />}
        <HexPlatform spin={false} />
        <Suspense fallback={null}>
          {current && <Model key={`${current}-${String(dissolve)}`} id={current} position={[0, 0.62, 0]} animation={clip}
            dissolve={dissolve} onDissolved={() => setTimeout(() => setDissolve(false), 900)}
            onFinished={(c) => c !== "death" && c !== "open" && setClip("idle")} />}
          {current && <ClipList id={current} onClips={(list) => {
            setClips(list);
            setClip(list.includes("idle") ? "idle" : undefined);
          }} />}
        </Suspense>
        <OrbitControls target={[0, 1.1, 0]} minDistance={1.5} maxDistance={12} maxPolarAngle={1.45} />
      </Canvas>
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
