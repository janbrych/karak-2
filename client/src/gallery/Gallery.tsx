/**
 * Galerie 3D modelů (`?galerie`) – prohlížení figurek, příšer a rekvizit z Blenderu
 * na dlaždici ve stylu hry. Slouží ke schválení stylu a ke kontrole modelů.
 */
import { Suspense, useEffect, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { Atmosphere } from "../scene/Lights.tsx";
import { HexPlatform } from "../scene/HexPlatform.tsx";
import { Model } from "../scene/Model.tsx";

export function Gallery() {
  const [ids, setIds] = useState<string[]>([]);
  const [current, setCurrent] = useState<string>(new URLSearchParams(location.search).get("model") ?? "");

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
        <HexPlatform spin={false} />
        <Suspense fallback={null}>
          {current && <Model key={current} id={current} position={[0, 0.62, 0]} />}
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
        <p className="hint">Táhni myší pro otočení, kolečkem přiblížíš.</p>
      </div>
    </>
  );
}
