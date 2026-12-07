/**
 * Ukázka hodu kostkami (`?kostky`) – kontrola kroku 5.9: kostky musí dopadnout na čísla v panelu.
 */
import { Suspense, useState } from "react";
import { OrbitControls } from "@react-three/drei";
import { maskOf } from "@game/shared";
import * as THREE from "three";
import { GameCanvas } from "../scene/GameCanvas.tsx";
import { Tile } from "../scene/Tile.tsx";
import { Model } from "../scene/Model.tsx";
import { FLOOR_Y } from "../scene/tileLayout.ts";
import { CombatDice, type Roll } from "../scene/combat/CombatDice.tsx";

const d6 = () => 1 + Math.floor(Math.random() * 6);

export function DiceDemo() {
  const [roll, setRoll] = useState<Roll>({ n: 1, dice: [6, 3], at: new THREE.Vector3() });
  const again = () => setRoll((r) => ({ n: r.n + 1, dice: [d6(), d6()], at: r.at }));
  return (
    <>
      <GameCanvas camera={{ position: [0, 9, 10], fov: 42 }}>
        <Tile def="doupe" openings={maskOf([0, 3])} seed="0,0" />
        <Suspense fallback={null}>
          <Model id="kostlivec" animation="idle" position={[0, FLOOR_Y, -0.4]} />
          <CombatDice key={roll.n} roll={roll} floorY={FLOOR_Y} />
        </Suspense>
        <OrbitControls target={[0, 0.6, 0.8]} />
      </GameCanvas>
      <div className="panel gallery">
        <h1>Hod kostkami</h1>
        <p>Server hodil: <b data-testid="dice">{roll.dice[0]} a {roll.dice[1]}</b></p>
        <button onClick={again}>Hodit znovu</button>
      </div>
    </>
  );
}
