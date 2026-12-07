/** Scéna rozehrané hry: deska + kamera, která sleduje dění (kroky 5.2–5.5). */
import { useMemo } from "react";
import * as THREE from "three";
import type { PublicGame } from "@game/shared";
import { Board } from "./Board.tsx";
import { CameraRig } from "../CameraRig.tsx";
import { focusKey } from "./focus.ts";
import { tileCenter } from "../style.ts";
import { FLOOR_Y } from "../tileLayout.ts";

type Props = { game: PublicGame; me: string; follow: boolean; onPanned: () => void };

export function GameScene({ game, me, follow, onPanned }: Props) {
  const key = focusKey(game);
  const focus = useMemo(() => tileCenter(key).add(new THREE.Vector3(0, FLOOR_Y + 0.4, 0)), [key]);
  return (
    <>
      <Board game={game} me={me} />
      <CameraRig focus={focus} follow={follow} onPanned={onPanned} leftInset={354} />
    </>
  );
}
