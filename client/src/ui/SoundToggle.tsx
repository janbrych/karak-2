/** Přepínače zvuku a hudby vpravo nahoře (krok 5.11), volba se pamatuje v localStorage. */
import { useEffect, useState } from "react";
import { Help } from "./Help.tsx";
import { onPrefs, setPrefs, soundPrefs, unlock } from "../audio/sound.ts";

export function SoundToggle() {
  const [p, setP] = useState(soundPrefs());
  const [help, setHelp] = useState(false);
  useEffect(() => onPrefs(() => setP(soundPrefs())), []);
  // „?“ otevře nápovědu odkudkoli (mimo psaní do políček)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === "INPUT") return;
      if (e.key === "?") setHelp((h) => !h);
      if (e.key === "Escape") setHelp(false);
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);
  return (
    <div className="sound-toggle">
      <button className="secondary small" title="Jak hrát (?)" onClick={() => setHelp(true)}>❔</button>
      {help && <Help onClose={() => setHelp(false)} />}
      <button className="secondary small" title={p.sfx ? "Vypnout zvuky" : "Zapnout zvuky"} aria-pressed={p.sfx}
        onClick={() => { unlock(); setPrefs({ sfx: !p.sfx }); }}>{p.sfx ? "🔊" : "🔇"}</button>
      <button className={`secondary small${p.music ? "" : " off"}`} title={p.music ? "Vypnout hudbu" : "Zapnout hudbu"} aria-pressed={p.music}
        onClick={() => { unlock(); setPrefs({ music: !p.music }); }}>🎵</button>
    </div>
  );
}
