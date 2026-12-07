/**
 * Figurky na desce (krok 5.4): hrdina chodí z pole na pole, reaguje na zásah a pád,
 * poražená příšera se rozpadne, otevřená truhla odklopí víko.
 */
import { useEffect, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { HeroId, MonsterId } from "@game/shared";
import { Model, type Clip } from "../Model.tsx";
import { SporeBurst } from "../effects/Spores.tsx";

/** Krátká jednorázová animace zvenku (útok v souboji…); `n` roste s každým novým povelem. */
export type Cue = { n: number; clip: Clip; delay?: number };

const WALK_SPEED = 2.6; // m/s
const TELEPORT_DIST = 7; // dál než sousední pole = portál, skok nebo návrat po pádu

type HeroProps = {
  hero: HeroId;
  target: THREE.Vector3;
  /** Kam se dívá, když stojí (ven ze středu dlaždice). */
  facing: number;
  hp: number;
  falls: number;
  cue?: Cue;
  scale?: number;
  /** Mezizastávky pohybu o víc polí (středy dlaždic po cestě, bez cíle) – jde po chodbách, ne přes zdi. */
  route?: { n: number; via: THREE.Vector3[] };
};

export function HeroFigure({ hero, target, facing, hp, falls, cue, scale = 1, route }: HeroProps) {
  const group = useRef<THREE.Group>(null);
  const [clip, setClip] = useState<Clip>("idle");
  const [burst, setBurst] = useState(0);
  const moving = useRef(false);
  const busy = useRef(false); // jednorázová animace (zásah, útok, pád) má přednost před chůzí
  const pendingTeleport = useRef(false);
  const prev = useRef({ hp, falls, placed: false });
  const via = useRef<THREE.Vector3[]>([]);
  useEffect(() => { via.current = route ? route.via.map((v) => v.clone()) : []; }, [route?.n]); // eslint-disable-line react-hooks/exhaustive-deps

  // první umístění bez animace
  useEffect(() => {
    if (prev.current.placed || !group.current) return;
    group.current.position.copy(target);
    group.current.rotation.y = facing;
    prev.current.placed = true;
  }, [target, facing]);

  // pád: animace smrti, pak přenesení na nové místo
  useEffect(() => {
    const p = prev.current;
    if (falls > p.falls) {
      busy.current = true;
      pendingTeleport.current = true;
      setClip("death");
      const t = setTimeout(() => {
        busy.current = false;
        pendingTeleport.current = false;
        teleport();
      }, 1700);
      p.falls = falls;
      p.hp = hp;
      return () => clearTimeout(t);
    }
    if (hp < p.hp && !busy.current) {
      busy.current = true;
      setClip("hit");
    }
    p.hp = hp;
  }, [hp, falls]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!cue) return;
    const t = setTimeout(() => {
      busy.current = true;
      setClip(cue.clip);
    }, (cue.delay ?? 0) * 1000);
    return () => clearTimeout(t);
  }, [cue?.n]); // eslint-disable-line react-hooks/exhaustive-deps

  function teleport() {
    const g = group.current;
    if (!g) return;
    g.position.copy(target);
    g.rotation.y = facing;
    moving.current = false;
    setBurst((b) => b + 1);
    setClip("idle");
  }

  useFrame((_, dt) => {
    const g = group.current;
    if (!g || !prev.current.placed || pendingTeleport.current) return;
    // další zastávka na cestě, nebo rovnou cíl
    const dest = via.current[0] ?? target;
    const to = dest.clone().sub(g.position);
    to.y = 0;
    const dist = to.length();
    if (via.current.length && (dist < 0.15 || dist > TELEPORT_DIST)) {
      if (dist > TELEPORT_DIST) { g.position.copy(dest); setBurst((b) => b + 1); } // kořenový průchod mezi zastávkami
      via.current.shift();
      return;
    }
    if (dist > TELEPORT_DIST) return teleport();
    if (dist < 0.02) {
      if (moving.current) {
        moving.current = false;
        if (!busy.current) setClip("idle");
      }
      g.rotation.y = turnTowards(g.rotation.y, facing, dt * 6);
      return;
    }
    if (!moving.current) {
      moving.current = true;
      if (!busy.current) setClip("walk");
    }
    const step = Math.min(dist, WALK_SPEED * Math.min(dt, 0.05));
    g.position.addScaledVector(to.normalize(), step);
    g.position.y = dest.y;
    g.rotation.y = turnTowards(g.rotation.y, Math.atan2(to.x, to.z), dt * 10);
  });

  return (
    <group ref={group} scale={scale}>
      <Model id={hero} animation={clip} onFinished={(c) => {
        if (c === "death") return; // leží, dokud nepřijde přenesení
        busy.current = false;
        setClip(moving.current ? "walk" : "idle");
      }} />
      {burst > 0 && <SporeBurst key={burst} color="#bfe8ff" />}
    </group>
  );
}

/** Otočení po nejkratší cestě. */
function turnTowards(from: number, to: number, k: number): number {
  let d = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return from + d * Math.min(1, k);
}

/** Příšera na dlaždici; `cue` = útok v souboji. */
export function MonsterFigure({ id, rotation, cue }: { id: MonsterId | "queen"; rotation: number; cue?: Cue }) {
  const [clip, setClip] = useState<Clip>("idle");
  useEffect(() => {
    if (!cue) return;
    const t = setTimeout(() => setClip(cue.clip), (cue.delay ?? 0) * 1000);
    return () => clearTimeout(t);
  }, [cue?.n]); // eslint-disable-line react-hooks/exhaustive-deps
  return <Model id={id} animation={clip} rotation={[0, rotation, 0]} onFinished={() => setClip("idle")} />;
}

/** Poražená příšera: chvíli ucukne, pak se rozpadne (`delay` = čas na hod kostkami). */
export function DyingMonster({ id, rotation, delay, onGone }: { id: MonsterId; rotation: number; delay: number; onGone: () => void }) {
  const [dissolve, setDissolve] = useState(false);
  const [clip, setClip] = useState<Clip>("idle");
  useEffect(() => {
    const a = setTimeout(() => setClip("hit"), delay * 1000);
    const b = setTimeout(() => setDissolve(true), delay * 1000 + 350);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, [delay]);
  return <Model id={id} animation={clip} rotation={[0, rotation, 0]} dissolve={dissolve} onDissolved={onGone} />;
}

/** Otevřená truhla: víko se odklopí, vyletí zlaté úlomky, pak truhla zmizí. */
export function OpeningChest({ rotation, onGone }: { rotation: number; onGone: () => void }) {
  useEffect(() => {
    const t = setTimeout(onGone, 2200);
    return () => clearTimeout(t);
  }, [onGone]);
  return (
    <group rotation={[0, rotation, 0]}>
      <Model id="truhla" animation="open" />
      <SporeBurst color="#ffd05a" count={30} />
    </group>
  );
}
