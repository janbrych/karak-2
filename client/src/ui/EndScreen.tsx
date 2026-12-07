/**
 * Obrazovka konce hry (krok 5.10): výhra (královna padla) nebo prohra všech (Sporoměr 12),
 * pořadí podle slávy s rozpisem odkud sláva je a pár statistik z celé hry.
 */
import { useState } from "react";
import { HEROES, RULES, ranking, type FameSource, type GameState, type PublicGame } from "@game/shared";
import { fameOf, portrait } from "./Hud.tsx";

const FAME_PARTS: [FameSource, string][] = [
  ["trophies", "trofeje"], ["chests", "truhly"], ["relics", "relikvie"], ["queen", "královna"], ["spores", "spory"],
];

export function EndScreen({ game, me, onLeave }: { game: PublicGame; me: string; onLeave: () => void }) {
  const [hidden, setHidden] = useState(false);
  const result = game.result;
  if (!result) return null;
  const order = ranking(game as unknown as GameState);
  const win = result.kind === "win";
  const iWon = win && result.winners.includes(me);

  if (hidden) {
    return (
      <div className="end-mini">
        <button onClick={() => setHidden(false)}>🏆 Výsledky</button>
      </div>
    );
  }

  return (
    <div className="end-screen" data-testid="end-screen">
      <div className={`panel end-panel ${win ? "win" : "loss"}`}>
        <p className="end-kicker">Konec hry · kolo {game.round}</p>
        <h1>{win ? (iWon ? "Vyhrál(a) jsi!" : `Vyhrává ${result.winners.map((w) => game.players[w].name).join(" a ")}`) : "Houba pohltila chrám"}</h1>
        <p className="center muted">
          {win
            ? `Houbová královna padla – poslední ránu zasadil(a) ${game.players[result.lastHit]?.name}. Vítězí nejvíc slávy.`
            : `Sporoměr dosáhl ${RULES.sporeMax}. Prohráli všichni – příště pálit spory dřív!`}
        </p>

        <ol className="ranking">
          {order.map((id, i) => {
            const p = game.players[id];
            const winner = win && result.winners.includes(id);
            return (
              <li key={id} className={`${winner ? "winner" : ""}${id === me ? " me" : ""}`}>
                <span className="place">{winner ? "🏆" : `${i + 1}.`}</span>
                {p.hero && <img className="portrait" src={portrait(p.hero)} alt="" />}
                <div className="pl-main">
                  <div className="pl-top">
                    <b>{p.name}</b><span className="muted">{p.hero ? HEROES[p.hero].name : ""}</span>
                    <span className="fame">★ {fameOf(p)}</span>
                  </div>
                  <div className="fame-parts">
                    {FAME_PARTS.filter(([k]) => p.fame[k] > 0).map(([k, label]) => <span key={k}>{label} {p.fame[k]}</span>)}
                    {fameOf(p) === 0 && <span>bez slávy</span>}
                  </div>
                  <div className="end-stats muted">
                    ⚔ {p.stats.kills} · ⬡ {p.stats.explored} · ♨ {p.stats.burned} · ✝ {p.stats.falls}
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
        <p className="hint center">⚔ poražené příšery · ⬡ objevené dlaždice · ♨ spálené spory · ✝ pády</p>

        <div className="row">
          <button className="grow" onClick={onLeave}>Nová hra</button>
          <button className="secondary grow" onClick={() => setHidden(true)}>Prohlédnout desku</button>
        </div>
      </div>
    </div>
  );
}
