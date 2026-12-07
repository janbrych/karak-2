import { StrictMode, Suspense, lazy } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.tsx";
// ukázky pro vývoj se stahují jen na požádání – hráči je nepotřebují (vylepšení 3)
const Gallery = lazy(() => import("./gallery/Gallery.tsx").then((m) => ({ default: m.Gallery })));
const TileDemo = lazy(() => import("./gallery/TileDemo.tsx").then((m) => ({ default: m.TileDemo })));
const DiceDemo = lazy(() => import("./gallery/DiceDemo.tsx").then((m) => ({ default: m.DiceDemo })));
const EndDemo = lazy(() => import("./gallery/EndDemo.tsx").then((m) => ({ default: m.EndDemo })));
import "./style.css";
import { play, unlock } from "./audio/sound.ts";

// zvuk smí začít až po první akci uživatele; každé tlačítko lehce cvakne
addEventListener("pointerdown", (e) => {
  unlock();
  if ((e.target as Element | null)?.closest?.("button:not(:disabled)")) play("click");
}, { capture: true });
addEventListener("keydown", () => unlock(), { capture: true, once: true });

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Suspense fallback={null}>{page()}</Suspense>
  </StrictMode>,
);

function page() {
  const q = new URLSearchParams(location.search);
  if (q.has("galerie")) return <Gallery />;
  if (q.has("dlazdice")) return <TileDemo />;
  if (q.has("kostky")) return <DiceDemo />;
  if (q.has("konec")) return <EndDemo />;
  return <App />;
}
