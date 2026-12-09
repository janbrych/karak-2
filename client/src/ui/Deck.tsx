/**
 * Balíček dlaždic (pravidla 10.2): jedna kupka rubem nahoru – co přijde, nikdo neví.
 * Průzkum se dělá klikem na modré pole 🧭 vedle hrdiny; panel jen ukazuje, kolik karet zbývá
 * a co dělat. Srdce chrámu je ve spodní třetině.
 */
import type { PublicGame } from "@game/shared";

export function Deck({ game, me }: { game: PublicGame; me: string }) {
  const turn = game.turn;
  if (game.phase !== "playing" || !turn) return null;
  const mine = turn.player === me;
  const left = game.deckLeft;
  const stack = Math.min(5, left);
  return (
    <div className={`panel deck${mine ? "" : " idle"}`} title="Balíček dlaždic rubem nahoru – táhne se vždy vrchní karta">
      <div className="deck-stack" aria-hidden>
        {Array.from({ length: Math.max(1, stack) }, (_, i) => (
          <span key={i} className={`deck-card${left === 0 ? " empty" : ""}`} style={{ transform: `translate(${i * 2}px, ${-i * 2}px)` }}>
            {i === stack - 1 && left > 0 ? "?" : ""}
          </span>
        ))}
      </div>
      <div className="deck-info">
        <p className="label">Balíček dlaždic</p>
        <p><b>{left}</b> {left === 1 ? "karta" : left >= 2 && left <= 4 ? "karty" : "karet"} rubem nahoru</p>
        <p className="muted small-text">
          {left === 0 ? "Chrám je celý objevený." : mine
            ? "Průzkum: klikni na modré pole 🧭 vedle hrdiny – vytáhne se náhodná dlaždice a hned na ní číhá příšera."
            : "Na každé nové dlaždici číhá příšera."}
        </p>
      </div>
    </div>
  );
}
