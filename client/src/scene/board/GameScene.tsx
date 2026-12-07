/** Scéna rozehrané hry: deska + kamera, která sleduje dění (kroky 5.2–5.5). */
import { Suspense, useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import type { Action, HexKey, PublicGame } from "@game/shared";
import { Board, type EventBatch } from "./Board.tsx";
import { CameraRig } from "../CameraRig.tsx";
import { focusKey } from "./focus.ts";
import { clickTargets } from "./layout.ts";
import { Targets } from "./Targets.tsx";
import { TilePreview } from "./TilePreview.tsx";
import { tileCenter } from "../style.ts";
import { FLOOR_Y } from "../tileLayout.ts";
import { CombatDice, type Roll } from "../combat/CombatDice.tsx";
import { ROLL_TIME } from "../combat/dice.ts";
import type { EmoteShow } from "../../ui/Emotes.tsx";

/** Jak dlouho po hodu drží kamera záběr na souboji (s). */
const CLOSE_UP_TIME = ROLL_TIME + 2.4;

type Props = {
  game: PublicGame; me: string; events?: EventBatch; legal: Action[]; onAction: (a: Action) => void;
  follow: boolean; onPanned: () => void; emote?: EmoteShow;
};

export function GameScene({ game, me, events, legal, onAction, follow, onPanned, emote }: Props) {
  // hod kostkami: z události souboje, nebo z čekajícího rozhodnutí o Přehozu osudu (hod už padl)
  const [roll, setRoll] = useState<Roll | null>(null);
  const [closeUp, setCloseUp] = useState<HexKey | null>(null);
  const pend = game.turn?.pending;
  const afterDice = pend?.kind === "combat" && pend.stage === "after" && pend.dice ? `${pend.target}:${pend.dice.join()}` : null;
  useEffect(() => {
    const c = events?.list.find((e) => e.type === "combat");
    if (!c || c.type !== "combat") return;
    setRoll({ n: events!.n, dice: c.dice, at: tileCenter(c.target) });
    setCloseUp(c.target);
    const t = setTimeout(() => setCloseUp(null), CLOSE_UP_TIME * 1000);
    return () => clearTimeout(t);
  }, [events]);
  useEffect(() => {
    if (!afterDice || pend?.kind !== "combat" || !pend.dice) return;
    setRoll({ n: Date.now(), dice: pend.dice, at: tileCenter(pend.target) });
  }, [afterDice]); // eslint-disable-line react-hooks/exhaustive-deps
  const fighting = pend?.kind === "combat" ? pend.target : closeUp;

  const key = fighting ?? focusKey(game);
  const focus = useMemo(() => tileCenter(key).add(new THREE.Vector3(0, FLOOR_Y + 0.4, 0)), [key]);
  const targets = useMemo(() => clickTargets(legal, game, me), [legal, game, me]);
  const pending = game.turn?.pending;
  const placing = pending && (pending.kind === "rotateTile" || pending.kind === "chooseTile") ? pending : null;
  return (
    <>
      <Board game={game} me={me} events={events} emote={emote} />
      <Targets targets={targets} game={game} onAction={onAction} />
      {placing && <TilePreview pending={placing} mine={game.turn?.player === me} onAction={onAction} />}
      {roll && <Suspense fallback={null}><CombatDice key={roll.n} roll={roll} floorY={FLOOR_Y} /></Suspense>}
      <CameraRig focus={focus} follow={follow || !!fighting} onPanned={onPanned} leftInset={180} closeUp={!!fighting} spin={game.phase === "ended"} />{/* HUD vlevo, karta hrdiny vpravo dole → střed jen mírně doprava */}
    </>
  );
}
