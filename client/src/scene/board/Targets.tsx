/**
 * Klikání na desce (krok 5.5): zvýrazní pole, kam smí hráč jít / prozkoumat / střílet / kouzlit.
 * Najetí myší ukáže popisek, kliknutí provede akci; míří-li na pole víc akcí, nabídne výběr.
 * Každý cíl má i ikonu (vylepšení 10) – neliší se jen barvou.
 * Na dotykové obrazovce (krok 5.12) není „najetí“ – první ťuknutí otevře nabídku s popisem, druhé potvrdí.
 */
import { useState } from "react";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import type { Action, HexKey, PublicGame } from "@game/shared";
import { tileCenter } from "../style.ts";
import { FLOOR_Y } from "../tileLayout.ts";
import { actionLabel } from "../../ui/text.ts";
import type { Target, TargetKind } from "./layout.ts";
import { uiPrefs } from "../../prefs.ts";

export const TARGET_COLOR: Record<TargetKind, string> = {
  move: "#9be36b", explore: "#6fc3ff", shoot: "#ff8a5a", spell: "#c9a8ff", burn: "#ffb04a",
};

/** Ikona cíle – pro barvoslepé a pro rychlou orientaci. */
export const TARGET_ICON: Record<TargetKind, string> = {
  move: "👣", explore: "🧭", shoot: "🏹", spell: "✦", burn: "♨",
};

const CAP = new THREE.CircleGeometry(2.55, 6).rotateX(-Math.PI / 2); // šestiúhelník s plochým vrchem jako dlaždice
const RING = new THREE.RingGeometry(2.55, 2.85, 6).rotateX(-Math.PI / 2);
const HIT = new THREE.CircleGeometry(2.95, 6).rotateX(-Math.PI / 2); // plochý – sedí přesně na zvýraznění
const hitMaterial = new THREE.MeshBasicMaterial({ visible: false });

type Props = { targets: Map<HexKey, Target[]>; game: PublicGame; onAction: (a: Action) => void };

export function Targets({ targets, game, onAction }: Props) {
  const [menu, setMenu] = useState<HexKey | null>(null);
  return (
    <group>
      {[...targets.entries()].map(([key, list]) => (
        <TargetTile key={key} hexKey={key} list={list} game={game} open={menu === key}
          onPick={(a) => { setMenu(null); onAction(a); }}
          onMenu={() => setMenu(menu === key ? null : key)} />
      ))}
    </group>
  );
}

function TargetTile({ hexKey, list, game, open, onPick, onMenu }: {
  hexKey: HexKey; list: Target[]; game: PublicGame; open: boolean;
  onPick: (a: Action) => void; onMenu: () => void;
}) {
  const [hover, setHover] = useState(false);
  const [mat] = useState(() => new THREE.MeshBasicMaterial({
    color: TARGET_COLOR[list[0].kind], transparent: true, opacity: 0.13, depthWrite: false, blending: THREE.AdditiveBlending, fog: true,
  }));
  const [ringMat] = useState(() => new THREE.MeshBasicMaterial({ color: TARGET_COLOR[list[0].kind], transparent: true, opacity: 0.7, depthWrite: false }));
  mat.color.set(TARGET_COLOR[list[0].kind]);
  ringMat.color.set(TARGET_COLOR[list[0].kind]);
  const empty = !game.board[hexKey]; // průzkum: pole ještě neexistuje → obrys u země
  const y = empty ? 0.06 : FLOOR_Y + 0.05;

  useFrame(({ clock }) => {
    const pulse = uiPrefs().calm ? 0.5 : 0.5 + 0.5 * Math.sin(clock.elapsedTime * 3.2); // méně animací → nepulzuje
    // prázdné místo (pokládání dlaždice) svítí jen jemně – je jich kolem desky hodně
    mat.opacity = empty ? (hover ? 0.16 : 0.02) + pulse * 0.02 : (hover ? 0.34 : 0.07) + pulse * 0.06;
    ringMat.opacity = hover ? 1 : 0.45 + pulse * 0.3;
  });

  const label = list.length === 1 ? actionLabel(list[0].action, game) : `${list.length} možnosti…`;
  return (
    <group position={tileCenter(hexKey)}>
      <mesh geometry={CAP} material={mat} position={[0, y, 0]} renderOrder={2} />
      <mesh geometry={RING} material={ringMat} position={[0, y + 0.01, 0]} renderOrder={2} />
      <mesh geometry={HIT} material={hitMaterial} position={[0, y + 0.02, 0]}
        onPointerOver={(e) => { e.stopPropagation(); setHover(true); document.body.style.cursor = "pointer"; }}
        onPointerOut={() => { setHover(false); document.body.style.cursor = ""; }}
        onClick={(e) => {
          e.stopPropagation();
          if (e.delta > ((e.nativeEvent as PointerEvent).pointerType === "touch" ? 14 : 6)) return; // to bylo otáčení kamery, ne klik (prst se víc chvěje)
          document.body.style.cursor = "";
          const touch = (e.nativeEvent as PointerEvent).pointerType === "touch";
          if (list.length === 1 && !touch) onPick(list[0].action);
          else onMenu();
        }} />
      {!hover && !open && (
        <Html position={[0, y + 0.35, 0]} center zIndexRange={[2, 0]} pointerEvents="none">
          <div className="target-icon" aria-hidden>{TARGET_ICON[list[0].kind]}</div>
        </Html>
      )}
      {(hover || open) && (
        <Html position={[0, 1.6, 0]} center zIndexRange={[20, 10]}>
          {open ? (
            <div className="target-menu">
              <button className="secondary small close" onClick={() => onMenu()} aria-label="Zavřít">✕</button>
              {list.map((t, i) => (
                <button key={i} className="small" style={{ borderColor: TARGET_COLOR[t.kind] }} onClick={() => onPick(t.action)}>
                  {actionLabel(t.action, game)}
                </button>
              ))}
            </div>
          ) : (
            <div className="target-label">{label}</div>
          )}
        </Html>
      )}
    </group>
  );
}
