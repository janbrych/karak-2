/**
 * Posun středu obrazu do strany, aby to důležité nebylo pod panelem.
 * `px` > 0 posune obraz doprava (panel vlevo), `px` < 0 doleva (panel vpravo).
 * Na úzkém displeji (mobil) je panel dole – pak se obraz posune o `pyNarrow` nahoru.
 */
import { useEffect } from "react";
import { useThree } from "@react-three/fiber";
import type * as THREE from "three";

export const WIDE = 760;

export function ViewShift({ px, pyNarrow = 0 }: { px: number; pyNarrow?: number }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  useEffect(() => {
    const wide = size.width > WIDE;
    const sx = wide ? px : 0, sy = wide ? 0 : pyNarrow;
    if (sx || sy) camera.setViewOffset(size.width, size.height, -sx, sy, size.width, size.height);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    return () => { camera.clearViewOffset(); camera.updateProjectionMatrix(); };
  }, [camera, size, px, pyNarrow]);
  return null;
}
