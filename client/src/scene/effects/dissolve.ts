/**
 * Rozpad příšery (krok 4.10): materiály modelu se postupně „vykousávají“ po malých kostičkách
 * (blokový šum – sedí k low-poly stylu), shora dolů, se svítícím fialovým okrajem.
 * `makeDissolvable(root)` vymění materiály za kopie s uniformou `uDissolve` 0 → 1.
 */
import * as THREE from "three";
import { palette } from "../style.ts";

export type DissolveUniforms = { uDissolve: { value: number }; uTop: { value: number }; uHeight: { value: number }; uEdge: { value: THREE.Color } };

export function makeDissolvable(root: THREE.Object3D, height = 1.5): DissolveUniforms {
  root.updateWorldMatrix(true, true);
  const box = new THREE.Box3().setFromObject(root);
  const u: DissolveUniforms = {
    uDissolve: { value: 0 },
    uTop: { value: box.max.y },
    uHeight: { value: Math.max(box.max.y - box.min.y, height * 0.3) },
    uEdge: { value: new THREE.Color(palette.spore.infected) },
  };
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const m = (o.material as THREE.MeshStandardMaterial).clone();
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, u);
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vDisPos;")
        .replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvDisPos = (modelMatrix * vec4(transformed, 1.0)).xyz;");
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", `#include <common>
uniform float uDissolve; uniform float uTop; uniform float uHeight; uniform vec3 uEdge; varying vec3 vDisPos;
float disHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }`)
        .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
float disN = disHash(floor(vDisPos * 11.0)) * 0.65 + clamp((uTop - vDisPos.y) / uHeight, 0.0, 1.0) * 0.35;
float disT = uDissolve * 1.12 - 0.06;
if (disN < disT) discard;
if (disN < disT + 0.03) totalEmissiveRadiance += uEdge * 2.2;`);
    };
    m.customProgramCacheKey = () => "dissolve";
    o.material = m;
    o.castShadow = false; // stín by se nerozpadal
  });
  return u;
}
