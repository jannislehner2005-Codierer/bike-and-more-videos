// Wheel-size video: MTB wheels, root, hardtail with variable wheel size, standing rider. Units cm, ground y = 0.
import React, { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { V3 } from "../../three/camera";
import { Dot, Rod } from "../../three/kit";
import { Ball, Chain, Chainring, Limb, Sprocket, Tube, driveSync } from "../../three/parts";
import { Look, MatKind, mat } from "../../three/Studio";

export const R20 = 26.4;
export const R29 = 37.3;
export const R32 = 40.4;
export const ROOT = 10;

/** knobby wheel, centre at origin, rotation about z */
export const MtbWheel: React.FC<{ look: Look; R: number; rotation: number; w?: number; rim?: MatKind; rimGlow?: number; spokes?: number; hub?: boolean; side?: MatKind }> = ({
  look,
  R,
  rotation,
  w = 2.9,
  rim = "alu",
  rimGlow = 0,
  spokes = 28,
}) => {
  const knobs = useRef<THREE.InstancedMesh>(null);
  const rows = 5;
  const n = Math.round(R * 1.9);
  const geo = useMemo(() => new THREE.BoxGeometry(0.75, 1.7, 0.95), []);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const e = new THREE.Euler();
    const quat = new THREE.Quaternion();
    const one = new THREE.Vector3(1, 1, 1);
    let k = 0;
    for (let i = 0; i < n; i++)
      for (let j = 0; j < rows; j++) {
        const b = ((j - 2) / 2) * 0.95; // section angle
        const a = ((i + (j % 2) * 0.5) / n) * Math.PI * 2;
        const r = R - w + Math.cos(b) * (w - 0.1);
        quat.setFromEuler(e.set(-b, 0, a, "ZXY"));
        m.compose(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, Math.sin(b) * (w - 0.1)), quat, one);
        knobs.current?.setMatrixAt(k++, m);
      }
    if (knobs.current) knobs.current.instanceMatrix.needsUpdate = true;
  }, [R, n, w]);
  const rimR = R - 2 * w - 0.3;
  const sp = useMemo(() => {
    const arr: [V3, V3][] = [];
    for (let i = 0; i < spokes; i++) {
      const s = i % 2 ? 1 : -1;
      const a = (i / spokes) * Math.PI * 2;
      const fa = a + (i % 4 < 2 ? 1 : -1) * 0.7;
      arr.push([
        [Math.cos(fa) * 2.7, Math.sin(fa) * 2.7, s * 3],
        [Math.cos(a) * (rimR - 0.6), Math.sin(a) * (rimR - 0.6), s * 0.3],
      ]);
    }
    return arr;
  }, [spokes, rimR]);
  return (
    <group rotation={[0, 0, rotation]}>
      <mesh material={mat("rubber", look)}>
        <torusGeometry args={[R - w, w - 0.55, 24, 140]} />
      </mesh>
      <instancedMesh ref={knobs} args={[geo, mat("black", look), n * rows]} frustumCulled={false} />
      <mesh material={mat(rim, look, { emissive: rimGlow })} scale={[1, 1, 1.5]}>
        <torusGeometry args={[rimR, 1.05, 14, 140]} />
      </mesh>
      {sp.map(([a, b], i) => (
        <Tube key={i} from={a} to={b} r={0.13} look={look} kind={i === 0 ? "accent" : "black"} />
      ))}
      <mesh rotation={[Math.PI / 2, 0, 0]} material={mat("darkSteel", look)}>
        <cylinderGeometry args={[1.8, 1.8, 6.4, 32]} />
      </mesh>
      {[-3, 3].map((z) => (
        <mesh key={z} position={[0, 0, z]} rotation={[Math.PI / 2, 0, 0]} material={mat("darkSteel", look)}>
          <cylinderGeometry args={[3.2, 3.2, 0.5, 32]} />
        </mesh>
      ))}
      <mesh rotation={[Math.PI / 2, 0, 0]} material={mat("black", look)}>
        <cylinderGeometry args={[0.9, 0.9, 9, 20]} />
      </mesh>
      {/* valve + rim sticker make the rotation readable */}
      <mesh position={[rimR - 1.6, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={mat("brass", look)}>
        <cylinderGeometry args={[0.35, 0.35, 3, 10]} />
      </mesh>
    </group>
  );
};

/** wheel-centre height when rolling over a round root at x = 0 */
export const rollY = (x: number, R: number, rho = ROOT) => {
  const d = R + rho;
  return Math.abs(x) >= d ? R : Math.max(R, Math.sqrt(d * d - x * x));
};
export const contactX = (R: number, rho = ROOT) => -Math.sqrt((R + rho) ** 2 - R * R);
/** steepness of the obstacle at first touch (rad) */
export const attack = (R: number, rho = ROOT) => Math.acos(R / (R + rho));

/** cut block of forest soil with a root across it */
export const Trail: React.FC<{ look: Look; x0: number; x1: number; z?: number; roots?: number[]; depth?: number }> = ({ look, x0, x1, z = 34, roots = [0], depth = 9 }) => {
  const stones = useMemo(() => {
    const a: { p: V3; r: number }[] = [];
    let s = 11;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 70; i++) {
      const x = x0 + rnd() * (x1 - x0);
      if (roots.some((r) => Math.abs(x - r) < 14)) continue;
      a.push({ p: [x, 0, (rnd() < 0.5 ? -1 : 1) * (z / 2) * (0.35 + 0.6 * rnd())], r: 0.5 + rnd() * 1.3 });
    }
    return a;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [x0, x1, z, roots.join()]);
  return (
    <group>
      <mesh position={[(x0 + x1) / 2, -1.2, 0]} material={mat("earth", look)}>
        <boxGeometry args={[x1 - x0, 2.4, z]} />
      </mesh>
      <mesh position={[(x0 + x1) / 2, -2.4 - depth / 2, 0]} material={mat("wood", look)}>
        <boxGeometry args={[x1 - x0, depth, z]} />
      </mesh>
      {stones.map((s, i) => (
        <mesh key={i} position={s.p} scale={[s.r * 1.4, s.r * 0.7, s.r]} material={mat(i % 3 ? "darkSteel" : "dirt", look)}>
          <icosahedronGeometry args={[1, 1]} />
        </mesh>
      ))}
      {roots.map((r) => (
        <group key={r} position={[r, 0, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} material={mat("wood", look, { emissive: 0.15 })}>
            <cylinderGeometry args={[ROOT, ROOT, z + 1, 40]} />
          </mesh>
          {[6.5, 3.6].map((rr) => (
            <mesh key={rr} position={[0, 0, z / 2 + 0.55]} material={mat("dirt", look)}>
              <torusGeometry args={[rr, 0.35, 8, 40]} />
            </mesh>
          ))}
          <mesh position={[0, 0, z / 2 + 0.5]} rotation={[Math.PI / 2, 0, 0]} material={mat("dirt", look, { emissive: 0.2 })}>
            <cylinderGeometry args={[ROOT - 1.2, ROOT - 1.2, 0.2, 40]} />
          </mesh>
        </group>
      ))}
    </group>
  );
};

// ------------------------------------------------------------------ hardtail

type V2 = [number, number];
/** size: 1 = large frame, 0 = small frame; geometry follows the wheel radius like on a real bike */
export const mtbGeo = (R: number, size: number) => {
  const bb: V2 = [44, 33];
  const reach = 40 + 10 * size;
  const fork = R + 14; // axle-to-crown needs to clear the tyre
  const ha = (65 * Math.PI) / 180;
  const headLen = 9 + 4 * size;
  // head tube bottom sits fork-length above the axle along the steering axis
  const hbY = R + fork * Math.sin(ha) - 1.5;
  const htY = hbY + headLen * Math.sin(ha);
  const ht: V2 = [bb[0] + reach, htY];
  const hb: V2 = [ht[0] + headLen * Math.cos(ha), hbY];
  const front: V2 = [hb[0] + fork * Math.cos(ha) + 4.4 * Math.sin(ha), R];
  const stl = 37 + 11 * size;
  const sa = (75 * Math.PI) / 180;
  const st: V2 = [bb[0] - Math.cos(sa) * stl, bb[1] + Math.sin(sa) * stl];
  const sh = 58 + 18 * size;
  const saddle: V2 = [bb[0] - Math.cos(sa) * sh, bb[1] + Math.sin(sa) * sh];
  return { bb, ht, hb, front, st, saddle, rear: [0, R] as V2, bar: [ht[0] + 1, ht[1] + 6] as V2, sa };
};

export const Mtb: React.FC<{ look: Look; R: number; size: number; dist: number; crank?: number; frame?: MatKind; steer?: number }> = ({ look, R, size, dist, crank, frame = "frame", steer = 0 }) => {
  const g = useMemo(() => mtbGeo(R, size), [R, size]);
  const T1 = 32;
  const T2 = 18;
  const sync = useMemo(() => driveSync(g.bb, T1, g.rear, T2), [g]);
  const wheelRot = -dist / R;
  const ring = crank ?? wheelRot / sync.ratio;
  const v = (p: V2, z = 0): V3 => [p[0], p[1], z];
  const tubes = useMemo(
    () =>
      [
        [g.bb, g.st, 1.9, 1.7],
        [[g.st[0] + 1, g.st[1] - 4], [g.ht[0], g.ht[1] - 2.5], 1.8, 2.0],
        [g.bb, [g.hb[0] - 0.5, g.hb[1] + 2.2], 2.9, 2.5],
        [g.hb, g.ht, 2.6, 2.5],
      ] as [V2, V2, number, number][],
    [g],
  );
  const Rr = 17;
  const ped = (a: number): V2 => [g.bb[0] + Math.sin(a) * Rr, g.bb[1] + Math.cos(a) * Rr];
  return (
    <group>
      {tubes.map(([a, b, r1, r2], i) => (
        <Rod2 key={i} a={v(a)} b={v(b)} r1={r1} r2={r2} kind={frame} look={look} />
      ))}
      <Ball at={v(g.st)} r={1.9} look={look} kind={frame} />
      <Ball at={v(g.bb)} r={3.1} look={look} kind={frame} />
      {[1, -1].map((s) => (
        <group key={s}>
          <Rod a={[g.bb[0], g.bb[1], s * 3.4]} b={[4, g.rear[1] - 0.5, s * 7]} r={1.15} kind={frame} look={look} />
          <Rod a={[4, g.rear[1] - 0.5, s * 7]} b={[0, g.rear[1], s * 7]} r={1.15} kind={frame} look={look} />
          <Rod a={[g.st[0] + 0.5, g.st[1] - 4, s * 2]} b={[0, g.rear[1], s * 7]} r={0.95} kind={frame} look={look} />
        </group>
      ))}
      <Rod a={v(g.st)} b={v([g.saddle[0], g.saddle[1] - 3])} r={1.4} kind="darkSteel" look={look} />
      <mesh position={[g.saddle[0] + 2, g.saddle[1] - 1.5, 0]} scale={[13.5, 1.9, 6]} material={mat("black", look)}>
        <sphereGeometry args={[1, 32, 18]} />
      </mesh>
      <mesh position={[g.saddle[0] + 10, g.saddle[1] - 1.6, 0]} scale={[8, 1.5, 2.6]} material={mat("black", look)}>
        <sphereGeometry args={[1, 28, 16]} />
      </mesh>
      {/* steering assembly rotates about the head axis */}
      <group position={v(g.hb)} rotation={[0, 0, (-25 * Math.PI) / 180]}>
        <group rotation={[0, steer, 0]}>
          <group rotation={[0, 0, (25 * Math.PI) / 180]} position={[0, 0, 0]}>
            <group position={[-g.hb[0], -g.hb[1], 0]}>
              {[1, -1].map((s) => {
                const top: V3 = [g.hb[0] + 2.2, g.hb[1] - 1.5, s * 6.6];
                const bot: V3 = [g.front[0], g.front[1], s * 6.6];
                const m: V3 = [top[0] * 0.55 + bot[0] * 0.45, top[1] * 0.55 + bot[1] * 0.45, s * 6.6];
                return (
                  <group key={s}>
                    <Rod a={top} b={bot} r={1.6} kind="steel" look={look} />
                    <Rod a={m} b={bot} r={2.2} kind="black" look={look} />
                    <Ball at={top} r={2.3} look={look} kind="black" />
                  </group>
                );
              })}
              <Rod a={[g.hb[0] + 2.2, g.hb[1] - 1.5, -6.6]} b={[g.hb[0] + 2.2, g.hb[1] - 1.5, 6.6]} r={2.2} kind="black" look={look} />
              <Rod a={v(g.ht)} b={v([g.ht[0] - 1.4, g.ht[1] + 3.4])} r={2.1} kind="black" look={look} />
              <Rod a={v([g.ht[0] - 1, g.ht[1] + 2.2])} b={v([g.bar[0] + 3, g.bar[1] - 2.5])} r={1.8} kind="black" look={look} />
              <Rod a={[g.bar[0] + 3, g.bar[1] - 2.5, -8]} b={[g.bar[0] + 3, g.bar[1] - 2.5, 8]} r={1.6} kind="black" look={look} />
              {[1, -1].map((s) => (
                <group key={s}>
                  <Rod a={[g.bar[0] + 3, g.bar[1] - 2.5, s * 8]} b={[g.bar[0], g.bar[1], s * 38]} r={1.2} kind="black" look={look} />
                  <Rod a={[g.bar[0] + 0.6, g.bar[1] - 0.5, s * 25]} b={[g.bar[0], g.bar[1], s * 38.4]} r={1.65} kind="rubber" look={look} />
                </group>
              ))}
              <group position={v(g.front)}>
                <MtbWheel look={look} R={R} rotation={wheelRot} />
              </group>
            </group>
          </group>
        </group>
      </group>
      <group position={v(g.rear)}>
        <MtbWheel look={look} R={R} rotation={wheelRot} />
      </group>
      <group position={[0, 0, 5]}>
        <group position={v(g.bb)}>
          <Chainring teeth={T1} look={look} rotation={ring} kind="darkSteel" />
        </group>
        <Sprocket teeth={T2} look={look} kind="steel" boreR={1.6} position={v(g.rear)} rotation={sync.rear0 + ring * sync.ratio} />
        <Chain path={sync.path} offset={ring * sync.R1 + sync.phase1} look={look} />
      </group>
      {[0, 1].map((k) => {
        const p = ped(-ring + k * Math.PI + 1.2);
        const s = k ? -1 : 1;
        return (
          <group key={k}>
            <Rod a={[g.bb[0], g.bb[1], s * 7.4]} b={[p[0], p[1], s * 7.4]} r={1.4} kind="black" look={look} />
            <mesh position={[p[0], p[1], s * 13]} material={mat("black", look)}>
              <boxGeometry args={[10, 1.8, 9.5]} />
            </mesh>
          </group>
        );
      })}
      <mesh position={v(g.bb)} rotation={[Math.PI / 2, 0, 0]} material={mat("darkSteel", look)}>
        <cylinderGeometry args={[2, 2, 15, 28]} />
      </mesh>
    </group>
  );
};

const Rod2: React.FC<{ a: V3; b: V3; r1: number; r2: number; kind: MatKind; look: Look }> = ({ a, b, r1, r2, kind, look }) => <Tube from={a} to={b} r={r1} r2={r2} look={look} kind={kind} />;

/** Standing mannequin facing +x, feet on y = 0, total height H (cm). */
export const Person: React.FC<{ look: Look; H: number; at: V3; jersey?: MatKind; armFwd?: number }> = ({ look, H, at, jersey = "jersey", armFwd = 0 }) => {
  const k = H / 180;
  const J = useMemo(() => {
    const limb = (s: number) => ({
      hip: [0, 88, s * 9] as V3,
      knee: [2.5, 48, s * 9.5] as V3,
      ank: [-1, 9, s * 10] as V3,
      sh: [0, 143, s * 19] as V3,
      el: [-3 + 16 * armFwd, 116 + 3 * armFwd, s * 23] as V3,
      ha: [4 + 36 * armFwd, 91 + 20 * armFwd, s * 22] as V3,
    });
    return [limb(1), limb(-1)];
  }, [armFwd]);
  return (
    <group position={at} scale={k}>
      {J.map((l, i) => (
        <group key={i}>
          <Limb from={l.hip} to={l.knee} r1={8.4} r2={6} look={look} kind="shorts" />
          <Limb from={l.knee} to={l.ank} r1={5.5} r2={3.7} look={look} kind="skin" />
          <mesh position={[4.5, 4, l.ank[2]]} scale={[13, 4.4, 5]} material={mat("white", look)}>
            <sphereGeometry args={[1, 28, 18]} />
          </mesh>
          <Limb from={l.sh} to={l.el} r1={5.6} r2={4.4} look={look} kind={jersey} />
          <Limb from={l.el} to={l.ha} r1={4} r2={3.1} look={look} kind="skin" />
          <Ball at={l.ha} r={4} look={look} kind="black" />
        </group>
      ))}
      <mesh position={[0, 93, 0]} scale={[11, 11, 17]} material={mat("shorts", look)}>
        <sphereGeometry args={[1, 32, 20]} />
      </mesh>
      <group scale={[1, 1, 1.35]}>
        <Limb from={[0, 101, 0]} to={[0, 135, 0]} r1={11.5} r2={13} look={look} kind={jersey} />
      </group>
      <Limb from={[0, 146, 0]} to={[1, 155, 0]} r1={5.5} r2={5} look={look} kind="skin" />
      <mesh position={[1.5, 167, 0]} scale={[10, 12, 9]} material={mat("skin", look)}>
        <sphereGeometry args={[1, 32, 24]} />
      </mesh>
      <mesh position={[0.5, 169.5, 0]} rotation={[0, 0, 0.12]} scale={[1.35, 1.05, 1.15]} material={mat("white", look)}>
        <sphereGeometry args={[10, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2]} />
      </mesh>
      {[3.6, -3.6].map((z) => (
        <Dot key={z} at={[10.6, 167.5, z]} r={1.3} kind="black" look={look} />
      ))}
    </group>
  );
};
