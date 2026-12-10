/** Ukázka obrazovky konce hry (`?konec`) – kontrola bez dohrání celé hry. */
import { publicView, startGame, type HeroId } from "@game/shared";
import { EndScreen } from "../ui/EndScreen.tsx";

export function EndDemo() {
  const heroes: HeroId[] = ["borek", "mirra", "zar", "sedka"];
  const { state } = startGame(heroes.map((hero, i) => ({ id: `p${i + 1}`, name: ["Jan", "Ema", "Bot Smrž", "Bot Hřib"][i], hero })), 7);
  const vp = [7.5, 5, 4, 2], big = [1, 2, 0, 1];
  ["p1", "p2", "p3", "p4"].forEach((id, i) => {
    const p = state.players[id];
    p.vp = vp[i];
    p.bigStones = big[i];
    p.fameBase = 8 - i * 2;
    p.stats = { kills: 9 - i * 2, explored: 6 - i, wins: 7 - i, losses: i + 1, outs: i % 2 };
  });
  state.round = 24;
  state.phase = "ended";
  state.result = { kind: "win", winners: ["p1"], lastHit: "p1" };
  return <EndScreen game={publicView(state)} me="p1" onLeave={() => location.assign("?")} />;
}
