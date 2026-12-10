/**
 * Obrazovka konce hry: královna padla (nebo došla kola), pořadí podle vítězných bodů z jantarů.
 */
import { useState } from "react";
import { HEROES, QUEEN_NAME, fame, ranking, type PublicGame } from "@game/shared";
import { portrait } from "./Hud.tsx";

const vpText = (v: number) => String(v).replace(".", ",");

export function EndScreen({ game, me, onLeave }: { game: PublicGame; me: string; onLeave: () => void }) {
  const [hidden, setHidden] = useState(false);
  const result = game.result;
  if (!result) return null;
  const order = ranking(game);
  const iWon = result.winners.includes(me);

  if (hidden) {
    return (
      <div className="end-mini">
        <button onClick={() => setHidden(false)}>🏆 Výsledky</button>
      </div>
    );
  }

  return (
    <div className="end-screen" data-testid="end-screen">
      <div className="panel end-panel win">
        <p className="end-kicker">Konec hry · kolo {game.round}</p>
        <h1>{iWon ? "Vyhrál(a) jsi!" : `Vyhrává ${result.winners.map((w) => game.players[w].name).join(" a ")}`}</h1>
        <p className="center muted">
          {result.lastHit
            ? `${QUEEN_NAME} padla – porazil(a) ji ${game.players[result.lastHit]?.name} a bere Královský jantar (4,5 bodu).`
            : "Došla kola – rozhodují jantary, které kdo nasbíral."}
          {" "}Vítězí nejvíc bodů; při shodě víc velkých jantarů.
        </p>

        <ol className="ranking">
          {order.map((id, i) => {
            const p = game.players[id];
            const winner = result.winners.includes(id);
            return (
              <li key={id} className={`${winner ? "winner" : ""}${id === me ? " me" : ""}`}>
                <span className="place">{winner ? "🏆" : `${i + 1}.`}</span>
                {p.hero && <img className="portrait" src={portrait(p.hero)} alt="" />}
                <div className="pl-main">
                  <div className="pl-top">
                    <b>{p.name}</b><span className="muted">{p.hero ? HEROES[p.hero].name : ""}</span>
                    <span className="fame" title="Vítězné body">🔶 {vpText(p.vp)}</span>
                  </div>
                  <div className="fame-parts">
                    <span>velké jantary {p.bigStones}</span>
                    <span>sláva ★ {fame(p)}</span>
                    {p.city && <span>město + {p.built.length} {p.built.length === 1 ? "budova" : p.built.length >= 2 && p.built.length <= 4 ? "budovy" : "budov"}</span>}
                  </div>
                  <div className="end-stats muted">
                    ⚔ {p.stats.kills} · ⬡ {p.stats.explored} · 🏆 {p.stats.wins} · ✝ {p.stats.outs}
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
        <p className="hint center">⚔ poražené skupiny · ⬡ objevené dílky · 🏆 vyhrané bitvy · ✝ bezvědomí</p>

        <div className="row">
          <button className="grow" onClick={onLeave}>Nová hra</button>
          <button className="secondary grow" onClick={() => setHidden(true)}>Prohlédnout desku</button>
        </div>
      </div>
    </div>
  );
}
