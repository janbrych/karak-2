/** Přepínače zvuku a hudby vpravo nahoře (krok 5.11), volba se pamatuje v localStorage. */
import { useEffect, useState } from "react";
import { onPrefs, setPrefs, soundPrefs, unlock } from "../audio/sound.ts";

export function SoundToggle() {
  const [p, setP] = useState(soundPrefs());
  useEffect(() => onPrefs(() => setP(soundPrefs())), []);
  return (
    <div className="sound-toggle">
      <button className="secondary small" title={p.sfx ? "Vypnout zvuky" : "Zapnout zvuky"} aria-pressed={p.sfx}
        onClick={() => { unlock(); setPrefs({ sfx: !p.sfx }); }}>{p.sfx ? "🔊" : "🔇"}</button>
      <button className={`secondary small${p.music ? "" : " off"}`} title={p.music ? "Vypnout hudbu" : "Zapnout hudbu"} aria-pressed={p.music}
        onClick={() => { unlock(); setPrefs({ music: !p.music }); }}>🎵</button>
    </div>
  );
}
