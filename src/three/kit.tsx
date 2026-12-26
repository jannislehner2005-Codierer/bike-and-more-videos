// Shared helpers for the daily videos: timeline envelopes, camera tracks (with hard cuts),
// anchored chips, sound effects, floor and glow markers.
import { Audio } from "@remotion/media";
import React, { useMemo } from "react";
import { Sequence, interpolate, staticFile } from "remotion";
import * as THREE from "three";
import { ChipSpec } from "../ui/Overlay";
import { CamState, V3, camLerp, ease, orbit, project } from "./camera";
import { Look, MatKind, mat } from "./Studio";

export const FPS = 30;
export const VW = 1080;
export const VH = 1920;
export const clampX = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
export const METAL_BG = { top: "#c3c8cf", bottom: "#1a2536" };
export const TOON_BG = { top: "#f6f7f9", bottom: "#c3cbd6" };

/** smooth 0..1 */
export const step = (t: number, a: number, b: number) => ease((t - a) / (b - a));
/** 0..1..0 envelope with smooth flanks of length f */
export const win = (t: number, a: number, b: number, f = 0.25) => Math.min(step(t, a, a + f), 1 - step(t, b - f, b));
export const q = (x: number, n = 20) => Math.round(x * n) / n;

/** near/far scale with the distance so the toon depth edges keep their precision */
export type CamKey = { t: number; c: CamState; cut?: boolean };
export const key = (t: number, target: V3, d: number, az: number, el: number, fov = 32, cut = false): CamKey => ({
  t,
  c: { ...orbit(target, d, az, el, fov), near: 2, far: 2500 },
  cut,
});
export const camTrack = (keys: CamKey[]) => (t: number): CamState => {
  if (t <= keys[0].t) return keys[0].c;
  for (let i = 1; i < keys.length; i++) {
    if (t < keys[i].t) {
      if (keys[i].cut) return keys[i - 1].c;
      return camLerp(keys[i - 1].c, keys[i].c, ease((t - keys[i - 1].t) / (keys[i].t - keys[i - 1].t)));
    }
  }
  return keys[keys.length - 1].c;
};

/** Chip position that follows a 3D point, kept clear of the title and caption zones. */
export const anchor =
  (camAt: (t: number) => CamState, p: (t: number) => V3, dx = 0, dy = 0): NonNullable<ChipSpec["px"]> =>
  (f) => {
    const t = f / FPS;
    const s = project(camAt(t), p(t), VW, VH);
    return {
      x: Math.max(0.24 * VW, Math.min(0.76 * VW, s.x + dx)),
      y: Math.max(0.235 * VH, Math.min(0.595 * VH, s.y + dy)),
    };
  };

export const Sfx: React.FC<{ at: number; name: string; vol?: number }> = ({ at, name, vol = 0.5 }) => (
  <Sequence from={Math.max(0, Math.round(at * FPS))} layout="none">
    <Audio src={staticFile(`audio/sfx_${name}.wav`)} volume={vol} />
  </Sequence>
);

export const Voice: React.FC<{ slug: string; dur: number }> = ({ slug, dur }) => (
  <>
    <Audio src={staticFile(`audio/vo_${slug}.wav`)} />
    <Audio src={staticFile(`audio/music_${slug}.wav`)} volume={(f) => interpolate(f, [dur - 45, dur], [1, 0], clampX)} />
  </>
);

/** Rod whose end points may change every frame (unit geometry + scale only). */
export const Rod: React.FC<{ a: V3; b: V3; r: number; kind: MatKind; look: Look; emissive?: number; opacity?: number }> = ({ a, b, r, kind, look, emissive, opacity }) => {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const d = vb.clone().sub(va);
  const len = Math.max(d.length(), 1e-3);
  const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return (
    <mesh position={va.add(vb).multiplyScalar(0.5)} quaternion={quat} scale={[r, len, r]} material={mat(kind, look, { emissive, opacity })}>
      <cylinderGeometry args={[1, 1, 1, 20]} />
    </mesh>
  );
};

export const Dot: React.FC<{ at: V3; r: number; kind: MatKind; look: Look; emissive?: number; opacity?: number }> = ({ at, r, kind, look, emissive, opacity }) => (
  <mesh position={at} scale={r} material={mat(kind, look, { emissive, opacity })}>
    <sphereGeometry args={[1, 28, 18]} />
  </mesh>
);

/** Arrow with cone head. */
export const Arrow3: React.FC<{ a: V3; b: V3; r: number; kind: MatKind; look: Look; emissive?: number }> = ({ a, b, r, kind, look, emissive }) => {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const dir = vb.clone().sub(va).normalize();
  const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  const neck = vb.clone().sub(dir.clone().multiplyScalar(r * 5));
  const mid = vb.clone().sub(dir.clone().multiplyScalar(r * 2.5));
  return (
    <group>
      <Rod a={a} b={[neck.x, neck.y, neck.z]} r={r} kind={kind} look={look} emissive={emissive} />
      <mesh position={mid} quaternion={quat} scale={r} material={mat(kind, look, { emissive })}>
        <coneGeometry args={[2.6, 5, 24]} />
      </mesh>
    </group>
  );
};

const ARC_N = 48;
/** Angle arc in the xy plane, from a0 to a1 (rad); drawn as rods so nothing is re-allocated. */
export const Arc3: React.FC<{ c: V3; R: number; a0: number; a1: number; r: number; kind: MatKind; look: Look; rotation?: V3 }> = ({ c, R, a0, a1, r, kind, look, rotation }) => {
  const n = Math.max(2, Math.ceil((Math.abs(a1 - a0) / (Math.PI * 2)) * ARC_N * 2));
  const pts: V3[] = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    pts.push([Math.cos(a) * R, Math.sin(a) * R, 0]);
  }
  return (
    <group position={c} rotation={rotation}>
      {pts.slice(1).map((p, i) => (
        <Rod key={i} a={pts[i]} b={p} r={r} kind={kind} look={look} emissive={0.8} />
      ))}
    </group>
  );
};

/** soft round contact shadow */
export const Shadow: React.FC<{ at: V3; sx: number; sz: number; o?: number }> = ({ at, sx, sz, o = 1 }) => {
  const m = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d")!;
    const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grd.addColorStop(0, "rgba(8,14,28,0.55)");
    grd.addColorStop(0.5, "rgba(8,14,28,0.24)");
    grd.addColorStop(1, "rgba(8,14,28,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false });
  }, []);
  m.opacity = o;
  return (
    <mesh position={at} rotation={[-Math.PI / 2, 0, 0]} scale={[sx, sz, 1]} material={m}>
      <planeGeometry args={[1, 1]} />
    </mesh>
  );
};

/** Scene starts must be ascending – catches wrong word occurrences ("das" #0 vs #1) at once. */
export const ordered = <X extends Record<string, number>>(T: X): X => {
  const e = Object.entries(T);
  for (let i = 1; i < e.length; i++) if (e[i][1] <= e[i - 1][1]) throw new Error(`timeline out of order: ${e[i - 1].join(" ")} -> ${e[i].join(" ")}`);
  return T;
};
