/** Scéna rozehrané hry: deska + kamera, která sleduje dění (kroky 5.2–5.5). */
import { useMemo } from "react";
import * as THREE from "three";
import type { Action, PublicGame } from "@game/shared";
import { Board, type EventBatch } from "./Board.tsx";
import { CameraRig } from "../CameraRig.tsx";
import { focusKey } from "./focus.ts";
import { clickTargets } from "./layout.ts";
import { Targets } from "./Targets.tsx";
import { TilePreview } from "./TilePreview.tsx";
import { tileCenter } from "../style.ts";
import { FLOOR_Y } from "../tileLayout.ts";

type Props = {
  game: PublicGame; me: string; events?: EventBatch; legal: Action[]; onAction: (a: Action) => void;
  follow: boolean; onPanned: () => void;
};

export function GameScene({ game, me, events, legal, onAction, follow, onPanned }: Props) {
  const key = focusKey(game);
  const focus = useMemo(() => tileCenter(key).add(new THREE.Vector3(0, FLOOR_Y + 0.4, 0)), [key]);
  const targets = useMemo(() => clickTargets(legal, game, me), [legal, game, me]);
  const pending = game.turn?.pending;
  const placing = pending && (pending.kind === "rotateTile" || pending.kind === "chooseTile") ? pending : null;
  return (
    <>
      <Board game={game} me={me} events={events} />
      <Targets targets={targets} game={game} onAction={onAction} />
      {placing && <TilePreview pending={placing} mine={game.turn?.player === me} onAction={onAction} />}
      <CameraRig focus={focus} follow={follow} onPanned={onPanned} leftInset={180} />{/* HUD vlevo, karta hrdiny vpravo dole → střed jen mírně doprava */}
    </>
  );
}
