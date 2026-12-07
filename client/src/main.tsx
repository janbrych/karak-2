import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.tsx";
import { Gallery } from "./gallery/Gallery.tsx";
import { TileDemo } from "./gallery/TileDemo.tsx";
import { DiceDemo } from "./gallery/DiceDemo.tsx";
import { EndDemo } from "./gallery/EndDemo.tsx";
import "./style.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {page()}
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
