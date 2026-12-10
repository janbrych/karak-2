/**
 * Balíček dílků: dvě kupky rubem nahoru – úroveň I (bližší, 1 skupina příšer) a úroveň II
 * (dál, 2 skupiny, bohatší suroviny, schovává Královnino doupě). Průzkum = klik na modré pole 🧭.
 */
import type { PublicGame } from "@game/shared";

export function Deck({ game, me }: { game: PublicGame; me: string }) {
  const turn = game.turn;
  if (game.phase !== "playing" || !turn) return null;
  const mine = turn.player === me;
  const left = game.deck1 + game.deck2;
  const stack = Math.min(5, left);
  const next = game.deck1 > 0 ? "I" : game.deck2 > 0 ? "II" : null;
  return (
    <div className={`panel deck${mine ? "" : " idle"}`} title="Dílky rubem nahoru – nejdřív se táhne úroveň I, pak II">
      <div className="deck-stack" aria-hidden>
        {Array.from({ length: Math.max(1, stack) }, (_, i) => (
          <span key={i} className={`deck-card${left === 0 ? " empty" : ""}${next === "II" ? " tier2" : ""}`} style={{ transform: `translate(${i * 2}px, ${-i * 2}px)` }}>
            {i === stack - 1 && next ? next : ""}
          </span>
        ))}
      </div>
      <div className="deck-info">
        <p className="label">Dílky</p>
        <p>I: <b>{game.deck1}</b> · II: <b>{game.deck2}</b> · příšer v sáčku <b>{game.bagLeft}</b></p>
        <p className="muted small-text">
          {left === 0 ? "Všechno je objevené." : mine
            ? `Průzkum: klikni na modré pole 🧭 – vyleze ${next === "II" ? "2 skupiny" : "1 skupina"} příšer.`
            : "Nad příšerami vidíš jejich sílu ⚔ a kořist."}
        </p>
      </div>
    </div>
  );
}
