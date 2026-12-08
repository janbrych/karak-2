/** Scéna rozehrané hry: deska + kamera, která sleduje dění (kroky 5.2–5.5). */
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import type { Action, HexKey, PublicGame } from "@game/shared";
import { Board, type EventBatch } from "./Board.tsx";
import { CameraRig } from "../CameraRig.tsx";
import { focusKey } from "./focus.ts";
import { clickTargets } from "./layout.ts";
import { Targets } from "./Targets.tsx";
import { TilePreview } from "./TilePreview.tsx";
import { SIZE, tileCenter } from "../style.ts";
import { boardBounds, fitDistance } from "./overview.ts";
import { FLOOR_Y } from "../tileLayout.ts";
import { CombatDice, type Roll } from "../combat/CombatDice.tsx";
import { ROLL_TIME } from "../combat/dice.ts";
import type { EmoteShow } from "../../ui/Emotes.tsx";

/** Jak dlouho po hodu drží kamera záběr na souboji (s). */
const CLOSE_UP_TIME = ROLL_TIME + 2.4;

type Props = {
  game: PublicGame; me: string; events?: EventBatch; legal: Action[]; onAction: (a: Action) => void;
  follow: boolean; onPanned: () => void; emote?: EmoteShow;
  /** Počítadlo stisků „Celá deska“ (0 = ještě nestisknuto). */
  overview?: number;
};

export function GameScene({ game, me, events, legal, onAction, follow, onPanned, emote, overview = 0 }: Props) {
  // hod kostkami: z události souboje, nebo z čekajícího rozhodnutí o Přehozu osudu (hod už padl)
  const [roll, setRoll] = useState<Roll | null>(null);
  const [closeUp, setCloseUp] = useState<HexKey | null>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const pend = game.turn?.pending;
  const afterDice = pend?.kind === "combat" && pend.stage === "after" && pend.dice ? `${pend.target}:${pend.dice.join()}` : null;
  useEffect(() => {
    const c = events?.list.find((e) => e.type === "combat");
    if (!c || c.type !== "combat") return;
    setRoll({ n: events!.n, dice: c.dice, at: tileCenter(c.target) });
    setCloseUp(c.target);
    // časovač nesmí zrušit další dávka událostí (jinak by kamera zůstala v přiblížení navždy)
    clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => setCloseUp(null), CLOSE_UP_TIME * 1000);
  }, [events]);
  useEffect(() => () => clearTimeout(closeTimer.current), []);
  useEffect(() => {
    if (!afterDice || pend?.kind !== "combat" || !pend.dice) return;
    setRoll({ n: Date.now(), dice: pend.dice, at: tileCenter(pend.target) });
  }, [afterDice]); // eslint-disable-line react-hooks/exhaustive-deps
  const fighting = pend?.kind === "combat" ? pend.target : closeUp;

  const key = fighting ?? focusKey(game);
  const focus = useMemo(() => tileCenter(key).add(new THREE.Vector3(0, FLOOR_Y + 0.4, 0)), [key]);
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const tiles = Object.keys(game.board).length;
  const fit = useMemo(() => {
    if (!overview) return undefined;
    const b = boardBounds(Object.keys(game.board) as HexKey[], SIZE.tile);
    return { n: overview, center: new THREE.Vector3(b.x, FLOOR_Y, b.z), dist: fitDistance(b.r, camera.fov, camera.aspect || 1) };
  }, [overview, tiles]); // eslint-disable-line react-hooks/exhaustive-deps
  const targets = useMemo(() => clickTargets(legal, game, me), [legal, game, me]);
  const pending = game.turn?.pending;
  const placing = pending && (pending.kind === "rotateTile" || pending.kind === "chooseTile") ? pending : null;
  return (
    <>
      <Board game={game} me={me} events={events} emote={emote} />
      <Targets targets={targets} game={game} onAction={onAction} />
      {placing && <TilePreview pending={placing} mine={game.turn?.player === me} onAction={onAction} />}
      {roll && <Suspense fallback={null}><CombatDice key={roll.n} roll={roll} floorY={FLOOR_Y} /></Suspense>}
      <CameraRig focus={focus} follow={follow || !!fighting} onPanned={onPanned} leftInset={180} closeUp={!!fighting} spin={game.phase === "ended"} overview={fit} />{/* HUD vlevo, karta hrdiny vpravo dole → střed jen mírně doprava */}
    </>
  );
}
