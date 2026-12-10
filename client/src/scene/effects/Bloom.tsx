/**
 * Postprocessing (krok 4.10, vylepšení grafiky): scéna se kreslí do HDR bufferu a pak:
 *  1. **GTAO** – ambient occlusion: tmavnutí v koutech, mezi sloupky a pod figurkami. Dává scéně hloubku
 *     (bez něj vypadala plochá, protože sloupky měly všude stejný jas).
 *  2. **Záře** (bloom) – jen svítící věci nad prahem (houby, oči, runy, oltář…).
 *  3. **Vinětace a barvy** – tmavší okraje, mírně sytější střed: oko jde na desku.
 *  4. Tone mapping + sRGB (OutputPass).
 * Bez další knihovny – všechno jsou passy přímo z three.js.
 */
import { useEffect, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { LOW, ULTRA } from "../quality.ts";

/** Efekty jsou jen ve vysoké kvalitě – na mobilu a s `?efekty=0` se vypnou (viz `quality.ts`). */
export const EFFECTS_ON = !LOW;

/** Vinětace + jemné zvýšení sytosti (v lineárním HDR, před tone mappingem). */
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, vignette: { value: 0.24 }, saturation: { value: 0.97 } },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform float vignette; uniform float saturation;
    varying vec2 vUv;
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      float l = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
      c.rgb = max(mix(vec3(l), c.rgb, saturation), 0.0);
      // měkčí stíny: černá se zvedne do tmavě zelenkavé (méně tvrdý kontrast)
      c.rgb = c.rgb * 0.95 + vec3(0.010, 0.013, 0.009);
      vec2 d = vUv - 0.5;
      c.rgb *= 1.0 - vignette * smoothstep(0.25, 0.85, dot(d, d) * 2.2);
      gl_FragColor = c;
    }`,
};

export function Bloom({ strength = 0.5, radius = 0.75, threshold = 1.15, ao = true }: {
  strength?: number; radius?: number; threshold?: number; ao?: boolean;
}) {
  const { gl, scene, camera, size } = useThree();
  const { composer, gtao } = useMemo(() => {
    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: ULTRA ? 8 : 4 });
    const c = new EffectComposer(gl, target);
    c.addPass(new RenderPass(scene, camera));
    let g: GTAOPass | null = null;
    if (ao) {
      g = new GTAOPass(scene, camera, 1, 1);
      g.output = GTAOPass.OUTPUT.Default;
      g.blendIntensity = 0.75;
      // poloměr v metrech: mezery mezi sloupky a stín pod figurkou, ne celé stěny
      g.updateGtaoMaterial({ radius: 0.55, distanceExponent: 1.6, thickness: 1.2, scale: 1.25, samples: ULTRA ? 24 : 12 });
      g.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: ULTRA ? 16 : 12 });
      c.addPass(g);
    }
    c.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), strength, radius, threshold));
    c.addPass(new ShaderPass(GradeShader));
    c.addPass(new OutputPass()); // tone mapping + sRGB
    return { composer: c, gtao: g };
  }, [gl, scene, camera, strength, radius, threshold, ao]);

  useEffect(() => {
    composer.setPixelRatio(gl.getPixelRatio());
    composer.setSize(size.width, size.height);
  }, [composer, gtao, gl, size]);
  useEffect(() => () => composer.dispose(), [composer]);

  // priorita 1 = kreslí composer místo výchozího renderu R3F
  useFrame((_, dt) => composer.render(dt), 1);
  return null;
}
