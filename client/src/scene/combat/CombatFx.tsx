/**
 * Efekty souboje (vylepšení grafiky) – podle časové osy z `choreo.ts`:
 *  - aréna: šestiúhelník kolem příšery pulzuje, dokud se kutálí kostky, pak blikne barvou výsledku,
 *  - světlo nad soubojem se rozsvítí (scéna kolem potemní – oko jde na souboj),
 *  - máchnutí (oblouk) nebo letící střela,
 *  - ZÁSAH: záblesk, světlo, jiskry (low-poly úlomky), tlaková vlna po zemi, otřes kamery,
 *  - prohra: druhý zásah – příšera vrátí úder hrdinovi.
 *
 * Světla jsou ve scéně pořád (jen s nulovou intenzitou): přidání světla by přinutilo three.js
 * znovu překompilovat všechny materiály a hra by na chvíli zamrzla.
 */
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { Fight } from "../board/Board.tsx";
import { COMBAT_REVEAL_DELAY, COUNTER_AFTER, IMPACT_AT, STRIKE_START } from "./choreo.ts";
import { FLOOR_Y } from "../tileLayout.ts";
import { uiPrefs } from "../../prefs.ts";

const R = COMBAT_REVEAL_DELAY;
const COUNTER = R + COUNTER_AFTER;
const END = R + 1.6;
const RESULT_COLOR = { win: "#9be36b", draw: "#ffe08a", loss: "#ff5a4a" } as const;
const SPARK_COLOR = { win: "#ffd36a", draw: "#cfe8ff", loss: "#ff7a4a" } as const;

/** Sdílený stav otřesu kamery – čte ho `CameraRig`. */
export const cameraShake = { at: -1, strength: 0 };

const ARENA = new THREE.RingGeometry(1.55, 1.7, 6).rotateX(-Math.PI / 2).rotateY(Math.PI / 6);
const SHOCK = new THREE.RingGeometry(0.85, 1, 6).rotateX(-Math.PI / 2);
const SLASH = new THREE.RingGeometry(0.55, 0.78, 18, 1, -1.1, 2.2);
const SPARK = new THREE.OctahedronGeometry(0.06, 0);
const BOLT = new THREE.OctahedronGeometry(0.11, 0);
const SPARKS = 30;

/** Měkký kulatý záblesk (canvas → textura), sdílený. */
const flashTexture = (() => {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.25, "rgba(255,240,200,0.8)");
  grad.addColorStop(1, "rgba(255,200,120,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();

const additive = (color: string, opacity = 1) => new THREE.MeshBasicMaterial({
  color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide,
});

type Burst = { at: THREE.Vector3; t0: number; color: string; up: THREE.Vector3 };

export function CombatFx({ fight }: { fight?: Fight }) {
  const t = useRef(99);
  const n = useRef(-1);
  const spot = useRef<THREE.PointLight>(null);
  const flashLight = useRef<THREE.PointLight>(null);
  const arena = useRef<THREE.Mesh>(null);
  const shock = useRef<THREE.Mesh>(null);
  const slash = useRef<THREE.Mesh>(null);
  const bolt = useRef<THREE.Mesh>(null);
  const flash = useRef<THREE.Sprite>(null);
  const sparks = useRef<THREE.InstancedMesh>(null);
  const bursts = useRef<Burst[]>([]);
  const vel = useMemo(() => Array.from({ length: SPARKS * 2 }, () => new THREE.Vector3()), []);
  const mats = useMemo(() => ({
    arena: additive("#ff9a4a", 0), shock: additive("#ffffff", 0), slash: additive("#fff2c8", 0),
    bolt: new THREE.MeshBasicMaterial({ color: new THREE.Color("#bfffe8").multiplyScalar(4), toneMapped: false }),
    spark: new THREE.MeshBasicMaterial({ color: "#ffffff", toneMapped: false }),
    flash: new THREE.SpriteMaterial({ map: flashTexture, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: 0 }),
  }), []);
  const tmp = useMemo(() => new THREE.Object3D(), []);
  const sparkColor = useMemo(() => new THREE.Color(), []);

  // barvy instancí připravit hned – jinak by se shader překompiloval až při prvním zásahu
  useEffect(() => {
    const sp = sparks.current;
    if (!sp) return;
    const white = new THREE.Color("#ffffff");
    for (let i = 0; i < SPARKS * 2; i++) sp.setColorAt(i, white);
  }, []);

  useEffect(() => {
    if (!fight || fight.n === n.current) return;
    n.current = fight.n;
    t.current = 0;
    bursts.current = [];
  }, [fight]);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const f = fight;
    t.current += dt;
    const time = t.current;
    const live = !!f && time < END;
    const calm = uiPrefs().calm;
    if (!live || !f) {
      if (spot.current) spot.current.intensity = 0;
      if (flashLight.current) flashLight.current.intensity = 0;
      for (const m of [arena, shock, slash, bolt]) if (m.current) m.current.visible = false;
      if (flash.current) flash.current.visible = false;
      if (sparks.current) sparks.current.visible = false;
      return;
    }
    const M = f.monster, H = f.heroAt;
    const toHero = H.clone().sub(M).setY(0).normalize();
    const hitPoint = M.clone().addScaledVector(toHero, f.ranged ? 0.25 : 0.5).setY(FLOOR_Y + 0.75);

    // světlo nad soubojem
    if (spot.current) {
      spot.current.position.set(M.x, FLOOR_Y + 2.8, M.z);
      const on = Math.min(1, time / 0.5) * (time > END - 0.6 ? Math.max(0, (END - time) / 0.6) : 1);
      spot.current.intensity = on * 9;
    }

    // aréna
    if (arena.current) {
      arena.current.visible = true;
      arena.current.position.set(M.x, FLOOR_Y + 0.03, M.z);
      if (time < R) {
        mats.arena.color.set("#ff9a4a");
        mats.arena.opacity = 0.35 + 0.25 * Math.sin(time * 9);
        arena.current.scale.setScalar(1.15 - 0.15 * Math.min(1, time / R));
      } else {
        mats.arena.color.set(RESULT_COLOR[f.result]);
        mats.arena.opacity = Math.max(0, 1 - (time - R) / 1.3);
        arena.current.scale.setScalar(1 + (time - R) * 0.15);
      }
    }

    // máchnutí (zblízka) těsně před zásahem
    if (slash.current) {
      const s = (time - (R - 0.07)) / 0.24;
      slash.current.visible = !f.ranged && s > 0 && s < 1;
      if (slash.current.visible) {
        slash.current.position.copy(hitPoint).addScaledVector(toHero, 0.35);
        slash.current.lookAt(slash.current.position.clone().add(toHero));
        slash.current.rotateZ(-0.6);
        slash.current.scale.setScalar(0.8 + s * 0.5);
        mats.slash.opacity = (1 - s) * 0.9;
      }
    }

    // střela (na dálku): z hrdiny obloukem do příšery, dopadne v okamžiku zásahu
    if (bolt.current) {
      const s = (time - (STRIKE_START + 0.12)) / (IMPACT_AT - 0.12);
      bolt.current.visible = f.ranged && s > 0 && s < 1;
      if (bolt.current.visible) {
        const from = H.clone().setY(FLOOR_Y + 0.9);
        bolt.current.position.lerpVectors(from, hitPoint, s);
        bolt.current.position.y += Math.sin(Math.PI * s) * 0.6;
        bolt.current.rotation.set(time * 20, time * 13, 0);
      }
    }

    // zásahy: hlavní v R, při prohře ještě protiúder do hrdiny
    const fire = (at: number, point: THREE.Vector3, color: string, strength: number) => {
      if (time >= at && time - dt < at) {
        bursts.current.push({ at: point.clone(), t0: at, color, up: toHero.clone().multiplyScalar(at === R ? -1 : 1) });
        if (!calm) { cameraShake.at = performance.now() / 1000; cameraShake.strength = strength; }
        const base = (bursts.current.length - 1) % 2 * SPARKS;
        for (let i = 0; i < SPARKS; i++) {
          const a = Math.random() * Math.PI * 2;
          vel[base + i].set(Math.cos(a) * (1 + Math.random() * 2.2), 1.5 + Math.random() * 3, Math.sin(a) * (1 + Math.random() * 2.2));
        }
      }
    };
    fire(R, hitPoint, SPARK_COLOR[f.result], f.result === "draw" ? 0.8 : 1);
    if (f.result === "loss") fire(COUNTER, H.clone().setY(FLOOR_Y + 0.8), "#ff4a3a", 1.1);

    // záblesk, světlo a tlaková vlna od posledního zásahu
    const last = bursts.current[bursts.current.length - 1];
    const since = last ? time - last.t0 : 99;
    if (flash.current) {
      flash.current.visible = !!last && since < 0.3;
      if (last && flash.current.visible) {
        flash.current.position.copy(last.at);
        flash.current.scale.setScalar((calm ? 1 : 2.6) * (0.4 + since / 0.3));
        mats.flash.opacity = 1 - since / 0.3;
        mats.flash.color.set(last.color);
      }
    }
    if (flashLight.current) {
      flashLight.current.intensity = last && since < 0.28 ? (1 - since / 0.28) * (calm ? 6 : 22) : 0;
      if (last) { flashLight.current.position.copy(last.at); flashLight.current.color.set(last.color); }
    }
    if (shock.current) {
      shock.current.visible = !!last && since < 0.45;
      if (last && shock.current.visible) {
        shock.current.position.set(last.at.x, FLOOR_Y + 0.04, last.at.z);
        shock.current.scale.setScalar(0.3 + (since / 0.45) * 2);
        mats.shock.opacity = 0.8 * (1 - since / 0.45);
        mats.shock.color.set(last.color);
      }
    }

    // jiskry: dvě sady (zásah a protiúder), gravitace, zmenšují se
    const sp = sparks.current;
    if (sp) {
      sp.visible = bursts.current.length > 0;
      for (let set = 0; set < 2; set++) {
        const b = bursts.current[set];
        if (b) sparkColor.set(b.color).multiplyScalar(3);
        for (let i = 0; i < SPARKS; i++) {
          const idx = set * SPARKS + i;
          const life = b ? time - b.t0 : 99;
          if (!b || life > 0.85 || calm) {
            tmp.scale.setScalar(0);
          } else {
            const v = vel[idx];
            tmp.position.set(b.at.x + v.x * life, b.at.y + v.y * life - 4.9 * life * life, b.at.z + v.z * life);
            tmp.rotation.set(life * 9 + i, life * 7, 0);
            tmp.scale.setScalar(1 - life / 0.85);
          }
          tmp.updateMatrix();
          sp.setMatrixAt(idx, tmp.matrix);
          if (b) sp.setColorAt(idx, sparkColor);
        }
      }
      sp.instanceMatrix.needsUpdate = true;
      if (sp.instanceColor) sp.instanceColor.needsUpdate = true;
    }
  });

  return (
    <group>
      <pointLight ref={spot} color="#ffd9a0" intensity={0} distance={7} decay={1.6} />
      <pointLight ref={flashLight} intensity={0} distance={6} decay={2} />
      <mesh ref={arena} geometry={ARENA} material={mats.arena} visible={false} renderOrder={3} />
      <mesh ref={shock} geometry={SHOCK} material={mats.shock} visible={false} renderOrder={3} />
      <mesh ref={slash} geometry={SLASH} material={mats.slash} visible={false} renderOrder={4} />
      <mesh ref={bolt} geometry={BOLT} material={mats.bolt} visible={false} />
      <sprite ref={flash} material={mats.flash} visible={false} renderOrder={5} />
      <instancedMesh ref={sparks} args={[SPARK, mats.spark, SPARKS * 2]} visible={false} frustumCulled={false} />
    </group>
  );
}
