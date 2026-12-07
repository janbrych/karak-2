import { palette } from "./style.ts";

/** Světlo a atmosféra podle stylu: šero, zelená mlha, teplé „slunce“ shora se stíny. */
export function Atmosphere() {
  const L = palette.light;
  return (
    <>
      <color attach="background" args={[palette.background]} />
      <fog attach="fog" args={[palette.fog.color, palette.fog.near, palette.fog.far]} />
      <hemisphereLight args={[L.sky, L.ground, L.hemisphere]} />
      <directionalLight position={L.sunPosition as [number, number, number]} intensity={L.sunIntensity} color={L.sun}
        castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-14} shadow-camera-right={14}
        shadow-camera-top={14} shadow-camera-bottom={-14} shadow-bias={-0.0004} />
    </>
  );
}
