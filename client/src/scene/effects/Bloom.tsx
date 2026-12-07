/**
 * Záře (krok 4.10): bloom jen na svítící věci. Scéna se kreslí do HDR bufferu a vše nad prahem
 * (emissive houby, oči, runy, oltář…) se rozmaže do záře. Obyčejně osvětlené plochy práh nepřekročí.
 * Bez další knihovny – EffectComposer a UnrealBloomPass jsou přímo v three.js.
 */
import { useEffect, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";

/** Efekty jdou vypnout parametrem `?efekty=0` (slabé zařízení, porovnání). */
export const EFFECTS_ON = typeof location === "undefined" || new URLSearchParams(location.search).get("efekty") !== "0";

export function Bloom({ strength = 0.85, radius = 0.45, threshold = 1.05 }: { strength?: number; radius?: number; threshold?: number }) {
  const { gl, scene, camera, size } = useThree();
  const composer = useMemo(() => {
    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
    const c = new EffectComposer(gl, target);
    c.addPass(new RenderPass(scene, camera));
    c.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), strength, radius, threshold));
    c.addPass(new OutputPass()); // tone mapping + sRGB
    return c;
  }, [gl, scene, camera, strength, radius, threshold]);

  useEffect(() => {
    composer.setPixelRatio(gl.getPixelRatio());
    composer.setSize(size.width, size.height);
  }, [composer, gl, size]);
  useEffect(() => () => composer.dispose(), [composer]);

  // priorita 1 = kreslí composer místo výchozího renderu R3F
  useFrame((_, dt) => composer.render(dt), 1);
  return null;
}
