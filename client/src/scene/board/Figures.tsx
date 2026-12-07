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
import { Html } from "@react-three/drei";
import { EmoteBubble, type EmoteShow } from "../../ui/Emotes.tsx";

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
  /** Sláva a jed – změny vyletí jako čísla nad hlavou (vylepšení 5). */
  fame?: number;
  poison?: number;
  /** Zpoždění čísel (po souboji až po dopadu kostek). */
  floatDelay?: number;
  emote?: EmoteShow;
};

export function HeroFigure({ hero, target, facing, hp, falls, cue, scale = 1, route, fame = 0, poison = 0, floatDelay = 0, emote }: HeroProps) {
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
      <Floaters hp={hp} fame={fame} poison={poison} delay={floatDelay} />
      <EmoteBubble emote={emote} />
    </group>
  );
}

type Float = { id: number; text: string; cls: string };
let floatId = 0;

/** −1 ❤ / +3 ❤ / ☠ / ★+2 nad hlavou, když se změní životy, jed nebo sláva. */
function Floaters({ hp, fame, poison, delay }: { hp: number; fame: number; poison: number; delay: number }) {
  const [items, setItems] = useState<Float[]>([]);
  const prev = useRef({ hp, fame, poison });
  useEffect(() => {
    const p = prev.current;
    const add: Float[] = [];
    if (hp !== p.hp) add.push({ id: ++floatId, text: `${hp > p.hp ? "+" : "−"}${Math.abs(hp - p.hp)} ❤`, cls: hp > p.hp ? "heal" : "dmg" });
    if (poison > p.poison) add.push({ id: ++floatId, text: `☠ ${poison}`, cls: "poison" });
    if (fame > p.fame) add.push({ id: ++floatId, text: `★ +${fame - p.fame}`, cls: "fame" });
    prev.current = { hp, fame, poison };
    if (!add.length) return;
    const show = setTimeout(() => setItems((l) => [...l, ...add]), delay * 1000);
    const hide = setTimeout(() => setItems((l) => l.filter((f) => !add.includes(f))), delay * 1000 + 1700);
    return () => { clearTimeout(show); clearTimeout(hide); };
  }, [hp, fame, poison]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      {items.map((f, i) => (
        <Html key={f.id} position={[0, 1.55 + i * 0.32, 0]} center zIndexRange={[15, 5]} style={{ pointerEvents: "none" }}>
          <div className={`floater ${f.cls}`}>{f.text}</div>
        </Html>
      ))}
    </>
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
