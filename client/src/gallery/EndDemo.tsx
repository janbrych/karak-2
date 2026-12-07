/** Ukázka obrazovky konce hry (`?konec`, `?konec=prohra`) – kontrola kroku 5.10 bez dohrání celé hry. */
import { publicView, startGame, type HeroId } from "@game/shared";
import { EndScreen } from "../ui/EndScreen.tsx";

export function EndDemo() {
  const loss = new URLSearchParams(location.search).get("konec") === "prohra";
  const heroes: HeroId[] = ["borek", "mirra", "zar", "sedka"];
  const { state } = startGame(heroes.map((hero, i) => ({ id: `p${i + 1}`, name: ["Jan", "Ema", "Bot Smrž", "Bot Hřib"][i], hero })), 7);
  const fame = [[3, 2, 3, 4, 1], [4, 1, 0, 0, 1], [2, 0, 5, 0, 2], [1, 1, 0, 0, 0]];
  ["p1", "p2", "p3", "p4"].forEach((id, i) => {
    const [trophies, chests, relics, queen, spores] = fame[i];
    state.players[id].fame = { trophies, chests, relics, queen, spores };
    state.players[id].stats = { kills: trophies + 1, explored: 6 - i, falls: i % 2, burned: spores };
  });
  state.round = 14;
  state.phase = "ended";
  state.result = loss ? { kind: "loss" } : { kind: "win", winners: ["p1"], lastHit: "p1" };
  return <EndScreen game={publicView(state)} me="p1" onLeave={() => location.assign("?")} />;
}
