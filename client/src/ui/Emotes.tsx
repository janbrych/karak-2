/** Rychlé reakce (vylepšení 6): lišta tlačítek a bublina nad hrdinou. */
import { Html } from "@react-three/drei";
import { EMOTES, type Emote } from "@game/shared";
import { play } from "../audio/sound.ts";

export type EmoteShow = { n: number; player: string; emoji: Emote };

export function EmoteBar({ onEmote }: { onEmote: (e: Emote) => void }) {
  return (
    <div className="emote-bar" aria-label="Rychlé reakce">
      {EMOTES.map((e) => <button key={e} className="secondary small" onClick={() => onEmote(e)}>{e}</button>)}
    </div>
  );
}

/** Bublina nad figurkou – po 2,5 s sama zmizí (CSS animace). */
export function EmoteBubble({ emote, y = 1.9 }: { emote?: EmoteShow; y?: number }) {
  if (!emote) return null;
  return (
    <Html key={emote.n} position={[0, y, 0]} center zIndexRange={[16, 6]} style={{ pointerEvents: "none" }}>
      <div className="emote-bubble">{emote.emoji}</div>
    </Html>
  );
}

export const emoteSound = () => play("pickup");
