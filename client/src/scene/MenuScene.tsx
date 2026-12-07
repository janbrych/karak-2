/**
 * Úvodní scéna za menu a lobby (krok 5.1): Brána chrámu, kolem ní se postupně odkryjí dlaždice
 * a na Bráně stojí hrdinové. V lobby jen ti, které si hráči vybrali.
 */
import { neighbor, hexKey, maskOf, opposite, HEROES, ORIGIN, type Edge, type HeroId, type TileDefId } from "@game/shared";
import { Tile } from "./Tile.tsx";
import { Model } from "./Model.tsx";
import { tileCenter } from "./style.ts";
import { FLOOR_Y } from "./tileLayout.ts";

/** Sousedé Brány: typ a druhý průchod (první vždy míří k Bráně). */
const RING: { edge: Edge; def: TileDefId; extra: Edge[] }[] = [
  { edge: 0, def: "chodba", extra: [0] },
  { edge: 1, def: "doupe", extra: [2] },
  { edge: 2, def: "svatyne", extra: [0, 2] },
  { edge: 3, def: "pokladnice", extra: [] },
  { edge: 4, def: "koren", extra: [1] },
  { edge: 5, def: "zamoreny", extra: [3, 5] },
];

const ALL_HEROES = Object.keys(HEROES) as HeroId[];

export function MenuScene({ heroes = ALL_HEROES }: { heroes?: HeroId[] }) {
  return (
    <group>
      <Tile def="brana" openings={maskOf([0, 1, 2, 3, 4, 5])} seed="0,0" reveal={{ from: null, delay: 0.2 }} />
      {RING.map(({ edge, def, extra }, i) => {
        const key = hexKey(neighbor(ORIGIN, edge));
        const toGate = opposite(edge);
        return (
          <Tile key={key} def={def} openings={maskOf([toGate, ...extra])} seed={key} position={tileCenter(key)}
            infected={def === "zamoreny"} reveal={{ from: toGate, delay: 1.1 + i * 0.3 }} />
        );
      })}
      {heroes.map((id) => {
        // pevné místo podle hrdiny – při výběru v lobby nikdo neposkakuje
        const a = (ALL_HEROES.indexOf(id) / ALL_HEROES.length) * Math.PI * 2 + Math.PI / 6;
        const x = Math.sin(a) * 1.05, z = Math.cos(a) * 1.05;
        return <Model key={id} id={id} animation="idle" position={[x, FLOOR_Y, z]} rotation={[0, a, 0]} />;
      })}
    </group>
  );
}
