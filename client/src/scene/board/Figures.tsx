/**
 * Figurky na desce (krok 5.4): hrdina chodí z pole na pole, reaguje na zásah a pád,
 * poražená příšera se rozpadne, otevřená truhla odklopí víko.
 *
 * Vylepšení grafiky: chůze s poskokem a náklonem, barevný šestiúhelník pod hrdinou a choreografie
 * souboje (`combat/choreo.ts`) – výpad, zásah, odražení; hrdina ustoupí až po souboji.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { HeroId, MonsterId } from "@game/shared";
import { Model, type Clip } from "../Model.tsx";
import { MONSTER_MODEL } from "../modelMap.ts";
import { SporeBurst } from "../effects/Spores.tsx";
import { Html } from "@react-three/drei";
import { EmoteBubble, type EmoteShow } from "../../ui/Emotes.tsx";
import { palette } from "../style.ts";
import { uiPrefs } from "../../prefs.ts";
import { COUNTER_AFTER, IMPACT_AT, STRIKE_START, STRIKE_TIME, heroPose, monsterPose, type Pose, type Result } from "../combat/choreo.ts";

/** Krátká jednorázová animace zvenku (útok v souboji…); `n` roste s každým novým povelem. */
export type Cue = { n: number; clip: Clip; delay?: number };
/** Souboj, jak ho má figurka sehrát: kde je soupeř a jak to dopadlo. `n` = číslo souboje. */
export type Strike = { n: number; foe: THREE.Vector3; result: Result; ranged: boolean };

const WALK_SPEED = 2.6; // m/s
const STEP_LEN = 0.42; // m – délka kroku (jeden poskok)
const TELEPORT_DIST = 7; // dál než sousední pole = portál, skok nebo návrat po pádu
/** Stav ze serveru přijde těsně před událostmi souboje – chvíli počkat, ať hrdina neuteče před kostkami. */
const SETTLE = 0.07; // s

const RING = new THREE.RingGeometry(0.36, 0.47, 6).rotateX(-Math.PI / 2).rotateY(Math.PI / 6);

type HeroProps = {
  hero: HeroId;
  target: THREE.Vector3;
  /** Kam se dívá, když stojí (ven ze středu dlaždice). */
  facing: number;
  hp: number;
  falls: number;
  cue?: Cue;
  strike?: Strike;
  scale?: number;
  mine?: boolean;
  /** Mezizastávky pohybu o víc polí (středy dlaždic po cestě, bez cíle) – jde po chodbách, ne přes zdi. */
  route?: { n: number; via: THREE.Vector3[] };
  /** Sláva a jed – změny vyletí jako čísla nad hlavou (vylepšení 5). */
  fame?: number;
  poison?: number;
  /** Zpoždění čísel (po souboji až po dopadu kostek). */
  floatDelay?: number;
  emote?: EmoteShow;
};

export function HeroFigure({ hero, target, facing, hp, falls, cue, strike, scale = 1, mine = false, route, fame = 0, poison = 0, floatDelay = 0, emote }: HeroProps) {
  const group = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null); // poskok, náklon a výpad – nad pohybem po desce
  const [clip, setClip] = useState<Clip>("idle");
  const [burst, setBurst] = useState(0);
  const moving = useRef(false);
  const busy = useRef(false); // jednorázová animace (zásah, útok, pád) má přednost před chůzí
  const pendingTeleport = useRef(false);
  const prev = useRef({ hp, falls, placed: false });
  const via = useRef<THREE.Vector3[]>([]);
  const walked = useRef(0);
  const clock = useRef(0);
  const targetSince = useRef(0);
  const fight = useRef<{ s: Strike; start: number } | null>(null);
  useEffect(() => { via.current = route ? route.via.map((v) => v.clone()) : []; }, [route?.n]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { targetSince.current = clock.current; }, [target.x, target.z]);
  useEffect(() => {
    if (strike) fight.current = { s: strike, start: clock.current + STRIKE_START };
  }, [strike?.n]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Zbývá do konce souboje (s) – do té doby hrdina drží místo. */
  const fightLeft = () => (fight.current ? fight.current.start + STRIKE_TIME - clock.current : 0);
  /** Za kolik s přijde rána od příšery (zásah na hrdinu), 0 = žádný souboj. */
  const untilCounter = () => (fight.current ? Math.max(0, fight.current.start + IMPACT_AT + COUNTER_AFTER - clock.current) : 0);

  // první umístění bez animace
  useEffect(() => {
    if (prev.current.placed || !group.current) return;
    group.current.position.copy(target);
    group.current.rotation.y = facing;
    prev.current.placed = true;
  }, [target, facing]);

  // zranění a pád: reakce až ve chvíli, kdy rána opravdu dopadne (po kostkách)
  useEffect(() => {
    const p = prev.current;
    const hurt = hp < p.hp, fell = falls > p.falls;
    p.hp = hp;
    p.falls = falls;
    if (!hurt && !fell) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    timers.push(setTimeout(() => {
      const wait = untilCounter() * 1000;
      timers.push(setTimeout(() => {
        if (fell) {
          busy.current = true;
          pendingTeleport.current = true;
          setClip("death");
          timers.push(setTimeout(() => { busy.current = false; pendingTeleport.current = false; teleport(); }, 1700));
        } else if (!busy.current || fight.current) {
          busy.current = true;
          setClip("hit");
        }
      }, wait));
    }, SETTLE * 1000));
    return () => timers.forEach(clearTimeout);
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
    clock.current += dt;
    const g = group.current, b = body.current;
    if (!g || !b || !prev.current.placed) return;
    const calm = uiPrefs().calm;

    // souboj: drží místo, dívá se na soupeře a sehraje výpad
    if (fight.current && fightLeft() > 0) {
      const { s, start } = fight.current;
      const to = s.foe.clone().sub(g.position).setY(0);
      g.rotation.y = turnTowards(g.rotation.y, Math.atan2(to.x, to.z), dt * 10);
      const reach = Math.min(1.1, Math.max(0.2, to.length() - 0.65));
      const pose = calm ? { z: 0, y: 0, tilt: 0 } : heroPose(clock.current - start, s.result, reach, s.ranged);
      applyPose(b, pose);
      if (moving.current) { moving.current = false; if (!busy.current) setClip("idle"); }
      return;
    }
    if (fight.current) fight.current = null;
    if (pendingTeleport.current) return;
    if (clock.current - targetSince.current < SETTLE) return; // ještě může přijít souboj

    // další zastávka na cestě, nebo rovnou cíl
    const dest = via.current[0] ?? target;
    const to = dest.clone().sub(g.position);
    to.y = 0;
    const dist = to.length();
    if (via.current.length && (dist < 0.15 || dist > TELEPORT_DIST)) {
      if (dist > TELEPORT_DIST) { g.position.copy(dest); setBurst((n) => n + 1); } // kořenový průchod mezi zastávkami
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
      // doskok: tělo se srovná
      applyPose(b, { z: 0, y: b.position.y * Math.max(0, 1 - dt * 14), tilt: b.rotation.x * Math.max(0, 1 - dt * 10) });
      return;
    }
    if (!moving.current) {
      moving.current = true;
      if (!busy.current) setClip("walk");
    }
    const step = Math.min(dist, WALK_SPEED * Math.min(dt, 0.05));
    walked.current += step;
    g.position.addScaledVector(to.normalize(), step);
    g.position.y = dest.y;
    g.rotation.y = turnTowards(g.rotation.y, Math.atan2(to.x, to.z), dt * 10);
    // chůze: poskok na každý krok a náklon dopředu
    const hop = calm ? 0 : Math.abs(Math.sin((walked.current / STEP_LEN) * Math.PI)) * 0.075;
    applyPose(b, { z: 0, y: hop, tilt: calm ? 0 : 0.12 });
  });

  const accent = palette.heroes[hero].accent;
  const ringMat = useMemo(() => new THREE.MeshBasicMaterial({
    color: accent, transparent: true, opacity: mine ? 0.85 : 0.5, depthWrite: false, toneMapped: false,
  }), [accent, mine]);

  return (
    <group ref={group} scale={scale}>
      {/* barevný šestiúhelník pod hrdinou – kdo je kdo i z dálky */}
      <mesh geometry={RING} material={ringMat} position={[0, 0.015, 0]} renderOrder={1} />
      <group ref={body}>
        <Model id={hero} animation={clip} onFinished={(c) => {
          if (c === "death") return; // leží, dokud nepřijde přenesení
          busy.current = false;
          setClip(moving.current ? "walk" : "idle");
        }} />
      </group>
      {burst > 0 && <SporeBurst key={burst} color="#bfe8ff" />}
      <Floaters hp={hp} fame={fame} poison={poison} delay={floatDelay} />
      <EmoteBubble emote={emote} />
    </group>
  );
}

/** Náklon kolem paty figurky (osa x = dopředu/dozadu v jejím natočení). */
function applyPose(b: THREE.Group, p: Pose) {
  b.position.set(0, p.y, p.z);
  b.rotation.x = p.tilt;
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

/**
 * Výpad / odlet příšery v souboji: posun a náklon ve směru k hrdinovi (svět, ne natočení modelu).
 * `foe` = poloha hrdiny relativně k příšeře.
 */
function useMonsterStrike(strike: Strike | undefined) {
  const wrap = useRef<THREE.Group>(null);
  const t = useRef<number | null>(null);
  const axis = useMemo(() => new THREE.Vector3(), []);
  useEffect(() => { t.current = strike ? -STRIKE_START : null; }, [strike?.n]); // eslint-disable-line react-hooks/exhaustive-deps
  useFrame((_, dt) => {
    const w = wrap.current;
    if (!w || t.current === null || !strike) return;
    t.current += dt;
    const p = uiPrefs().calm ? { z: 0, y: 0, tilt: 0 } : monsterPose(t.current, strike.result);
    const d = strike.foe.clone().setY(0).normalize();
    w.position.set(d.x * p.z, p.y, d.z * p.z);
    axis.set(d.z, 0, -d.x);
    w.quaternion.setFromAxisAngle(axis, p.tilt);
    if (t.current > STRIKE_TIME) t.current = null;
  });
  return wrap;
}

/** Příšera na dlaždici; `cue` = útok v souboji, `strike` = výpad k hrdinovi. */
export function MonsterFigure({ id, rotation, cue, strike }: { id: MonsterId | "queen"; rotation: number; cue?: Cue; strike?: Strike }) {
  const [clip, setClip] = useState<Clip>("idle");
  const wrap = useMonsterStrike(strike);
  useEffect(() => {
    if (!cue) return;
    const t = setTimeout(() => setClip(cue.clip), (cue.delay ?? 0) * 1000);
    return () => clearTimeout(t);
  }, [cue?.n]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <group ref={wrap}>
      <Model id={MONSTER_MODEL[id]} animation={clip} rotation={[0, rotation, 0]} onFinished={() => setClip("idle")} />
    </group>
  );
}

/** Poražená příšera: odletí po zásahu dozadu, pak se rozpadne (`delay` = čas na hod kostkami). */
export function DyingMonster({ id, rotation, delay, strike, onGone }: {
  id: MonsterId; rotation: number; delay: number; strike?: Strike; onGone: () => void;
}) {
  const [dissolve, setDissolve] = useState(false);
  const [clip, setClip] = useState<Clip>("idle");
  const wrap = useMonsterStrike(strike);
  useEffect(() => {
    const a = setTimeout(() => setClip("hit"), delay * 1000);
    const b = setTimeout(() => setDissolve(true), delay * 1000 + 380);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, [delay]);
  return (
    <group ref={wrap}>
      <Model id={MONSTER_MODEL[id]} animation={clip} rotation={[0, rotation, 0]} dissolve={dissolve} onDissolved={onGone} />
    </group>
  );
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
