/**
 * Tři kupky dlaždic (pravidla v2): vrchní karta každé je vidět – hráč si vybere, ze které táhne.
 * Kamenec vidí i druhou kartu a po tahu z kupky tu vybírá jednu ze dvou.
 */
import {
  PILES, PILE_IDS, TILES, edgesOf, type Action, type PileId, type PublicGame, type TileCard,
} from "@game/shared";

const SYMBOL_ICON: Record<string, string> = {
  monster: "💀", chest: "🪙", key: "🗝", shrine: "✦", portal: "🌀", infected: "☣", queen: "👑", none: "", start: "",
};

/** Malý šestiúhelník s průchody (hrana 0 = nahoru, po směru hodin). */
export function TileGlyph({ card, size = 44 }: { card: TileCard; size?: number }) {
  const r = 20;
  const pts = Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 3) * i;
    return `${(Math.cos(a) * r).toFixed(1)},${(Math.sin(a) * r).toFixed(1)}`;
  }).join(" ");
  const def = TILES[card.def];
  return (
    <svg viewBox="-24 -24 48 48" width={size} height={size} aria-hidden className={`glyph glyph-${card.def}`}>
      <polygon points={pts} className="glyph-hex" />
      {edgesOf(card.pattern).map((e) => {
        const a = -Math.PI / 2 + (Math.PI / 3) * e;
        const d = r * Math.cos(Math.PI / 6);
        return <line key={e} x1={0} y1={0} x2={(Math.cos(a) * d).toFixed(1)} y2={(Math.sin(a) * d).toFixed(1)} className="glyph-way" />;
      })}
      <circle r={4.5} className="glyph-core" />
      {SYMBOL_ICON[def.symbol] && <text y={-9} textAnchor="middle" fontSize={11}>{SYMBOL_ICON[def.symbol]}</text>}
    </svg>
  );
}

export function Piles({ game, me, legal, onAction }: {
  game: PublicGame; me: string; legal: readonly Action[]; onAction: (a: Action) => void;
}) {
  const turn = game.turn;
  if (game.phase !== "playing" || !turn) return null;
  const mine = turn.player === me;
  const pend = turn.pending;
  const kamenec = game.players[me]?.hero === "kamenec";
  const can = (pile: PileId) => legal.some((a) => a.type === "drawPile" && a.pile === pile);

  if (mine && pend?.kind === "chooseTile") {
    return (
      <div className="panel piles">
        <p className="label">Znalost chrámu – vyber dlaždici</p>
        <div className="pile-row">
          {pend.cards.map((c, i) => (
            <button key={i} className="pile" onClick={() => onAction({ type: "chooseTile", index: i as 0 | 1 })}>
              <TileGlyph card={c} />
              <span className="pile-tile">{TILES[c.def].name}</span>
              <span className="pile-go">Vybrat</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className={`panel piles${mine ? "" : " idle"}`}>
      <p className="label">Kupky dlaždic {mine && !turn.explored ? "– táhni a polož kamkoli k desce" : ""}</p>
      <div className="pile-row">
        {PILE_IDS.map((id) => {
          const pv = game.piles[id];
          const top = pv.top[0];
          const ok = mine && can(id);
          return (
            <button key={id} className={`pile${ok ? " ready" : ""}`} disabled={!ok} title={`${PILES[id].name}: ${PILES[id].hint}`}
              onClick={() => onAction({ type: "drawPile", pile: id })}>
              <span className="pile-name">{PILES[id].icon} {PILES[id].name} <span className="muted">{pv.left}</span></span>
              {top ? <TileGlyph card={top} /> : <span className="pile-empty">prázdná</span>}
              <span className="pile-tile">{top ? TILES[top.def].name : "–"}</span>
              {kamenec && pv.top[1] && <span className="pile-next muted">pod ní: {TILES[pv.top[1].def].name}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
