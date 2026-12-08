import { describe, expect, it } from "vitest";
import { Encoder, Decoder, Reflection } from "@colyseus/schema";
import {
  applyAction, createRng, fromWire, int, legalActions, publicView, startGame, tilesLeft, type HeroId, type WireGame,
} from "@game/shared";
import { GameSchema, syncGame } from "./sync.ts";

const lobby = (heroes: HeroId[]) => heroes.map((hero, i) => ({ id: `p${i + 1}`, name: `Hráč ${i + 1}`, hero }));

describe("synchronizace stavu do Schema", () => {
  it("po každé akci celé hry odpovídá Schema veřejnému pohledu", () => {
    for (const seed of [1, 2, 3]) {
      const { state: game } = startGame(lobby(["borek", "mirra", "vesna", "kamenec"]), seed);
      const s = new GameSchema();
      const rng = createRng(seed);
      for (let i = 0; i < 1500 && game.phase === "playing"; i++) {
        const actor = game.turn?.player ?? game.order.find((id) => game.turn?.trade?.to === id)!;
        const acts = legalActions(game, actor);
        applyAction(game, actor, acts[int(rng, 0, acts.length - 1)]);
        syncGame(s, game);
        if (i % 25 === 0 || game.phase !== "playing") {
          expect(fromWire(s.toJSON() as unknown as WireGame)).toEqual(publicView(game));
        }
      }
    }
  }, 30_000);

  it("klient přes síť dostane totéž (kódování Encoder → Decoder)", () => {
    const { state: game } = startGame(lobby(["zar", "sedka"]), 5);
    const s = new GameSchema();
    syncGame(s, game);
    const encoder = new Encoder(s);
    const decoder = Reflection.decode(Reflection.encode(encoder)) as Decoder;
    decoder.decode(encoder.encodeAll());
    const rng = createRng(9);
    for (let i = 0; i < 300 && game.phase === "playing"; i++) {
      const actor = game.turn?.player ?? game.order.find((id) => game.turn?.trade?.to === id)!;
      const acts = legalActions(game, actor);
      applyAction(game, actor, acts[int(rng, 0, acts.length - 1)]);
      syncGame(s, game);
      decoder.decode(encoder.encode());
      encoder.discardChanges();
    }
    const client = fromWire(decoder.state.toJSON() as unknown as WireGame);
    expect(client).toEqual(publicView(game));
  });

  it("veřejný pohled neobsahuje tajná data", () => {
    const { state: game } = startGame(lobby(["zar", "sedka"]), 5);
    const v = publicView(game) as Record<string, unknown>;
    for (const secret of ["deck", "monsterBag", "treasureBag", "rng"]) expect(v).not.toHaveProperty(secret);
    expect(v.deckLeft).toBe(tilesLeft(game));
    // z kupek je vidět jen počet a vrchní 2 karty
    const piles = v.piles as Record<string, { left: number; top: unknown[] }>;
    expect(piles.saly.top.length).toBeLessThanOrEqual(2);
    expect(piles.saly.left).toBe(game.piles.saly.length);
    const s = new GameSchema();
    syncGame(s, game);
    const wire = JSON.stringify(s.toJSON());
    expect(wire).not.toContain("seed");
    expect(wire).not.toContain("monsterBag");
  });
});
