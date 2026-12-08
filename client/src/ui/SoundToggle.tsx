/**
 * Přepínače zvuku a hudby (krok 5.11) + ⚙ nastavení: hlasitost a „méně animací“ (vylepšení 10).
 * Volby se pamatují v localStorage.
 */
import { useEffect, useState } from "react";
import { Help } from "./Help.tsx";
import { onPrefs, setPrefs, soundPrefs, unlock } from "../audio/sound.ts";
import { setUiPrefs, useUiPrefs } from "../prefs.ts";

export function SoundToggle() {
  const [p, setP] = useState(soundPrefs());
  const [help, setHelp] = useState(false);
  const [settings, setSettings] = useState(false);
  const ui = useUiPrefs();
  useEffect(() => onPrefs(() => setP(soundPrefs())), []);
  // „?“ otevře nápovědu odkudkoli (mimo psaní do políček)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === "INPUT") return;
      if (e.key === "?") setHelp((h) => !h);
      if (e.key === "Escape") { setHelp(false); setSettings(false); }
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
      <button className="secondary small" title="Nastavení" aria-expanded={settings} onClick={() => setSettings((s) => !s)}>⚙</button>
      {settings && (
        <div className="panel settings-pop" role="dialog" aria-label="Nastavení">
          <label className="setting">
            <span>Hlasitost</span>
            <input type="range" min={0} max={100} step={5} value={Math.round(p.volume * 100)}
              aria-label="Hlasitost" onChange={(e) => { unlock(); setPrefs({ volume: Number(e.target.value) / 100 }); }} />
            <b>{Math.round(p.volume * 100)} %</b>
          </label>
          <label className="setting">
            <input type="checkbox" checked={ui.calm} onChange={(e) => setUiPrefs({ calm: e.target.checked })} />
            <span>Méně animací <span className="muted">(kamera nepluje ani se netočí)</span></span>
          </label>
        </div>
      )}
    </div>
  );
}
