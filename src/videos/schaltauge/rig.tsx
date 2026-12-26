// Rear derailleur, hanger and a chain that follows a real S-path in 3D (metal look). Units cm.
// Origin = rear axle, x forward, y up, +z = drive side.
import React, { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { V3 } from "../../three/camera";
import { Dot, Rod } from "../../three/kit";
import { Cassette, Chainring, PITCH, ROLLER_R, Sprocket, Tube, Wheel, extrude, pitchRadius, plateShape } from "../../three/parts";
import { Look, mat } from "../../three/Studio";

type V2 = [number, number];
export const COGS = [11, 12, 13, 14, 15, 17, 19, 21, 24, 27, 30, 34];
export const cogZ = (i: number) => (COGS.length - 1 - i) * 0.39 - 2.2;
export const cogR = (i: number) => {
  const a = Math.floor(i);
  const b = Math.min(COGS.length - 1, a + 1);
  return pitchRadius(COGS[a]) + (pitchRadius(COGS[b]) - pitchRadius(COGS[a])) * (i - a);
};
export const BOLT: V2 = [-0.9, -3.0];
export const HINGE_Y = -1.35;
export const HZ = 3.35; // hanger plane
const PULLEY = 12;
const PR = pitchRadius(PULLEY);
export const RING: V2 = [41, -7];
const RING_T = 40;

export const guidePos = (cog: number): V2 => [0.5, -(cogR(cog) + PR + 1.35)];
export const tensionPos = (cog: number): V2 => {
  const g = guidePos(cog);
  return [g[0] + 2.9, g[1] - 5.6];
};

/** rotate a point of the derailleur about the bent hanger (th > 0 leans towards the spokes) */
export const tilt = (p: V3, th: number): V3 => {
  const dy = p[1] - HINGE_Y;
  const dz = p[2] - HZ;
  return [p[0], HINGE_Y + dy * Math.cos(th) - dz * Math.sin(th), HZ + dy * Math.sin(th) + dz * Math.cos(th)];
};

// ------------------------------------------------------------------ chain path

type P = { p: V3; th: number };
type Circle = { c: V2; R: number; s: 1 | -1; map: (x: number, y: number) => P; steps: number };

/** closed belt over circles (s = +1 ccw, -1 cw) via directed tangents */
const route = (cs: Circle[]) => {
  const n = cs.length;
  const dir: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = cs[i];
    const b = cs[(i + 1) % n];
    const dx = b.c[0] - a.c[0];
    const dy = b.c[1] - a.c[1];
    dir.push(Math.atan2(dy, dx) - Math.asin((b.s * b.R - a.s * a.R) / Math.hypot(dx, dy)));
  }
  const pts: P[] = [];
  const seg: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const c = cs[i];
    const din = dir[(i + n - 1) % n];
    let sweep = dir[i] - din;
    while (sweep * c.s < 0) sweep += c.s * 2 * Math.PI;
    while (sweep * c.s > 2 * Math.PI) sweep -= c.s * 2 * Math.PI;
    const first = pts.length;
    for (let k = 0; k <= c.steps; k++) {
      const d = din + (sweep * k) / c.steps;
      // point = c - s R n(d), n = left normal
      pts.push(c.map(c.c[0] + c.s * c.R * Math.sin(d), c.c[1] - c.s * c.R * Math.cos(d)));
    }
    seg.push([first, pts.length - 1]);
  }
  pts.push(pts[0]);
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].p[0] - pts[i - 1].p[0], pts[i].p[1] - pts[i - 1].p[1], pts[i].p[2] - pts[i - 1].p[2]));
  const length = cum[cum.length - 1];
  const at = (s0: number): P => {
    const s = ((s0 % length) + length) % length;
    let lo = 0;
    let hi = cum.length - 1;
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (cum[m] <= s) lo = m;
      else hi = m;
    }
    const k = (s - cum[lo]) / (cum[hi] - cum[lo] || 1);
    const a = pts[lo];
    const b = pts[hi];
    return { p: [a.p[0] + (b.p[0] - a.p[0]) * k, a.p[1] + (b.p[1] - a.p[1]) * k, a.p[2] + (b.p[2] - a.p[2]) * k], th: a.th + (b.th - a.th) * k };
  };
  return { at, length, mid: seg.map(([a, b]) => (cum[a] + cum[b]) / 2) };
};

export type DriveState = { cog: number; th: number; offset: number; jitter?: number };

export const solveDrive = ({ cog, th, offset, jitter = 0 }: DriveState) => {
  const z = cogZ(cog);
  const g = guidePos(cog);
  const tn = tensionPos(cog);
  const flat = (x: number, y: number): P => ({ p: [x, y, z + jitter], th: 0 });
  const tl = (x: number, y: number): P => ({ p: tilt([x, y, z], th), th });
  const path = route([
    { c: RING, R: pitchRadius(RING_T), s: -1, map: (x, y) => ({ p: [x, y, 0], th: 0 }), steps: 120 },
    { c: tn, R: PR, s: -1, map: tl, steps: 60 },
    { c: g, R: PR, s: 1, map: tl, steps: 60 },
    { c: [0, 0], R: cogR(cog), s: -1, map: flat, steps: 90 },
  ]);
  const n = 2 * Math.round(path.length / PITCH / 2);
  const pitch = path.length / n;
  // wheel rotations: seat a tooth gap on the roller next to the middle of each arc, stay continuous
  const rot = (k: number, c: V2, teeth: number, R: number, s: number) => {
    const i = Math.round((path.mid[k] - offset) / pitch);
    const r = path.at(offset + i * pitch).p;
    const a = Math.atan2(r[1] - c[1], r[0] - c[0]);
    const st = (2 * Math.PI) / teeth;
    const want = (s * offset) / R;
    return a + Math.round((want - a) / st) * st;
  };
  const ci = Math.round(cog);
  return {
    path,
    n,
    pitch,
    ring: rot(0, RING, RING_T, pitchRadius(RING_T), -1),
    tension: rot(1, tn, PULLEY, PR, -1),
    guide: rot(2, g, PULLEY, PR, 1),
    cog: rot(3, [0, 0], COGS[ci], pitchRadius(COGS[ci]), -1),
    ci,
    g,
    tn,
    z,
  };
};
type Solved = ReturnType<typeof solveDrive>;

const MAXN = 170;
const HID = new THREE.Matrix4().makeScale(0, 0, 0);

export const Chain3D: React.FC<{ look: Look; s: Solved; offset: number }> = ({ look, s, offset }) => {
  const geos = useMemo(() => {
    const cyl = (r: number, l: number, n: number) => {
      const g = new THREE.CylinderGeometry(r, r, l, n);
      g.rotateX(Math.PI / 2);
      return g;
    };
    return {
      outer: extrude(plateShape(PITCH, 0.56, 0.43), 0.07, 0.018),
      inner: extrude(plateShape(PITCH, 0.53, 0.41), 0.07, 0.018),
      roller: cyl(ROLLER_R, 0.24, 20),
      pin: cyl(0.18, 0.56, 14),
    };
  }, []);
  const refs = { o: useRef<THREE.InstancedMesh>(null), i: useRef<THREE.InstancedMesh>(null), r: useRef<THREE.InstancedMesh>(null), p: useRef<THREE.InstancedMesh>(null) };
  useLayoutEffect(() => {
    const { path, n, pitch } = s;
    const ps: P[] = [];
    for (let i = 0; i < n; i++) ps.push(path.at(offset + i * pitch));
    const m = new THREE.Matrix4();
    const X = new THREE.Vector3();
    const Y = new THREE.Vector3();
    const Z = new THREE.Vector3();
    const pos = new THREE.Vector3();
    let oi = 0;
    let ii = 0;
    for (let i = 0; i < n; i++) {
      const a = ps[i];
      const b = ps[(i + 1) % n];
      X.set(b.p[0] - a.p[0], b.p[1] - a.p[1], b.p[2] - a.p[2]).normalize();
      const th = (a.th + b.th) / 2;
      Z.set(0, -Math.sin(th), Math.cos(th));
      Y.crossVectors(Z, X).normalize();
      Z.crossVectors(X, Y).normalize();
      m.makeBasis(X, Y, Z);
      const outer = i % 2 === 1;
      for (const d of outer ? [0.2, -0.2] : [0.115, -0.115]) {
        pos.set((a.p[0] + b.p[0]) / 2, (a.p[1] + b.p[1]) / 2, (a.p[2] + b.p[2]) / 2).addScaledVector(Z, d);
        m.setPosition(pos);
        if (outer) refs.o.current?.setMatrixAt(oi++, m);
        else refs.i.current?.setMatrixAt(ii++, m);
      }
      m.setPosition(a.p[0], a.p[1], a.p[2]);
      refs.r.current?.setMatrixAt(i, m);
      refs.p.current?.setMatrixAt(i, m);
    }
    for (let k = oi; k < MAXN; k++) refs.o.current?.setMatrixAt(k, HID);
    for (let k = ii; k < MAXN; k++) refs.i.current?.setMatrixAt(k, HID);
    for (let k = n; k < MAXN; k++) {
      refs.r.current?.setMatrixAt(k, HID);
      refs.p.current?.setMatrixAt(k, HID);
    }
    for (const r of Object.values(refs)) if (r.current) r.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <group>
      <instancedMesh ref={refs.o} args={[geos.outer, mat("steel", look), MAXN]} frustumCulled={false} />
      <instancedMesh ref={refs.i} args={[geos.inner, mat("alu", look), MAXN]} frustumCulled={false} />
      <instancedMesh ref={refs.r} args={[geos.roller, mat("darkSteel", look), MAXN]} frustumCulled={false} />
      <instancedMesh ref={refs.p} args={[geos.pin, mat("steel", look), MAXN]} frustumCulled={false} />
    </group>
  );
};

// ------------------------------------------------------------------ hanger

const upperGeo = () => {
  const s = new THREE.Shape();
  s.moveTo(1.25, HINGE_Y);
  s.lineTo(1.5, 0);
  s.absarc(0, 0, 1.5, 0, Math.PI, false);
  s.lineTo(-1.55, HINGE_Y);
  s.closePath();
  const h = new THREE.Path();
  h.absarc(0, 0, 0.72, 0, Math.PI * 2, true);
  s.holes.push(h);
  return extrude(s, 0.42, 0.05, 32);
};
const lowerGeo = () => {
  // local origin on the hinge line
  const bx = BOLT[0];
  const by = BOLT[1] - HINGE_Y;
  const s = new THREE.Shape();
  s.moveTo(1.25, 0);
  s.quadraticCurveTo(0.35, -0.6, bx + 1.12, by);
  s.absarc(bx, by, 1.12, 0, -Math.PI, true);
  s.lineTo(-1.55, 0);
  s.closePath();
  const h = new THREE.Path();
  h.absarc(bx, by, 0.5, 0, Math.PI * 2, true);
  s.holes.push(h);
  return extrude(s, 0.42, 0.05, 32);
};

export const Hanger: React.FC<{ look: Look; th: number; glow?: number; kind?: "alu" | "accent" | "red" | "green" }> = ({ look, th, glow = 0, kind = "alu" }) => {
  const up = useMemo(upperGeo, []);
  const lo = useMemo(lowerGeo, []);
  const m = mat(kind, look, { emissive: Math.round(glow * 10) / 10 });
  return (
    <group position={[0, 0, HZ]}>
      <mesh geometry={up} material={m} />
      {/* bend line */}
      <mesh position={[-0.15, HINGE_Y, 0]} rotation={[0, 0, Math.PI / 2]} material={m}>
        <cylinderGeometry args={[0.26, 0.26, 2.75, 20]} />
      </mesh>
      <mesh geometry={lo} position={[0, HINGE_Y, 0]} rotation={[th, 0, 0]} material={m} />
    </group>
  );
};

// ------------------------------------------------------------------ derailleur

const hull = (a: V2, b: V2, r: number, r2: number) => {
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const s = new THREE.Shape();
  s.absarc(a[0], a[1], r, ang + Math.PI / 2, ang + Math.PI * 1.5, false);
  s.absarc(b[0], b[1], r2, ang - Math.PI / 2, ang + Math.PI / 2, false);
  s.closePath();
  return s;
};

export const Derailleur: React.FC<{ look: Look; s: Solved; th: number; barrel?: number; glow?: number; out?: number }> = ({ look, s, th, barrel = 0, glow = 0, out = 0 }) => {
  const g0 = useMemo(() => guidePos(6), []);
  const t0 = useMemo(() => tensionPos(6), []);
  const geo = useMemo(() => {
    const cage = hull([0, 0], [t0[0] - g0[0], t0[1] - g0[1]], 1.75, 1.55);
    const w = new THREE.Path();
    const k = hull([0.75, -1.45], [2.15, -4.15], 0.55, 0.45);
    w.setFromPoints(k.getPoints(20).reverse());
    cage.holes.push(w);
    const link = extrude(hull([BOLT[0], BOLT[1]], [g0[0], g0[1]], 0.95, 0.85), 0.5, 0.12, 24);
    return { cage: extrude(cage, 0.12, 0.04, 32), link };
  }, [g0, t0]);
  const dark = mat("black", look, { emissive: Math.round(glow * 10) / 10 });
  const cz = s.z;
  const gx = s.g;
  const Cyl: React.FC<{ x: number; y: number; z0: number; z1: number; r: number; k: "black" | "alu" | "steel" | "darkSteel" }> = ({ x, y, z0, z1, r, k }) => (
    <mesh position={[x, y, (z0 + z1) / 2]} rotation={[Math.PI / 2, 0, 0]} scale={[r, z1 - z0, r]} material={k === "black" ? dark : mat(k, look)}>
      <cylinderGeometry args={[1, 1, 1, 36]} />
    </mesh>
  );
  // slanted parallelogram: outer link hugs the bolt, inner end sits over the guide pulley
  const zB = 4.6;
  const zP = cz + 2.1;
  return (
    <group position={[0, HINGE_Y, HZ]} rotation={[th, 0, 0]}>
      <group position={[0, -HINGE_Y, -HZ + out]}>
        {/* B-knuckle */}
        <Cyl x={BOLT[0]} y={BOLT[1]} z0={3.65} z1={5.3} r={1.25} k="black" />
        <Cyl x={BOLT[0]} y={BOLT[1]} z0={5.2} z1={5.55} r={0.8} k="alu" />
        <Cyl x={BOLT[0]} y={BOLT[1]} z0={5.5} z1={5.6} r={0.42} k="darkSteel" />
        {/* parallelogram links */}
        <Tube from={[BOLT[0] + 0.55, BOLT[1] - 0.5, zB]} to={[gx[0] + 0.9, gx[1] + 0.9, zP]} r={0.55} look={look} kind="black" />
        <Tube from={[BOLT[0] - 0.75, BOLT[1] - 0.5, zB]} to={[gx[0] - 0.7, gx[1] + 0.7, zP]} r={0.55} look={look} kind="black" />
        <Tube from={[BOLT[0] - 0.1, BOLT[1] - 0.6, zB + 0.35]} to={[gx[0] + 0.1, gx[1] + 0.8, zP + 0.35]} r={0.75} look={look} kind="darkSteel" />
        {/* P-knuckle */}
        <Cyl x={gx[0]} y={gx[1]} z0={cz + 0.62} z1={cz + 3.0} r={1.5} k="black" />
        <Cyl x={gx[0]} y={gx[1]} z0={cz + 2.95} z1={cz + 3.2} r={0.85} k="alu" />
        {/* cage */}
        {[0.42, -0.42].map((d) => (
          <mesh key={d} geometry={geo.cage} position={[gx[0], gx[1], cz + d]} material={mat("darkSteel", look)} />
        ))}
        <Sprocket teeth={PULLEY} thickness={0.2} look={look} kind="black" boreR={0.6} rotation={s.guide} position={[gx[0], gx[1], cz]} />
        <Sprocket teeth={PULLEY} thickness={0.2} look={look} kind="black" boreR={0.6} rotation={s.tension} position={[s.tn[0], s.tn[1], cz]} />
        <Cyl x={gx[0]} y={gx[1]} z0={cz - 0.55} z1={cz + 0.55} r={0.6} k="alu" />
        <Cyl x={s.tn[0]} y={s.tn[1]} z0={cz - 0.6} z1={cz + 0.62} r={0.55} k="alu" />
        {/* barrel adjuster + cable stop */}
        <group position={[BOLT[0] - 2.0, BOLT[1] + 0.2, 4.5]} rotation={[0, 0, 0.9]}>
          <group rotation={[0, barrel, 0]}>
            <mesh material={mat("brass", look)}>
              <cylinderGeometry args={[0.55, 0.55, 1.2, 9]} />
            </mesh>
          </group>
          <mesh position={[0, -1.0, 0]} material={mat("darkSteel", look)}>
            <cylinderGeometry args={[0.38, 0.38, 0.9, 16]} />
          </mesh>
        </group>
      </group>
    </group>
  );
};

/** shifting cable from the barrel adjuster to the chainstay */
export const Cable: React.FC<{ look: Look }> = ({ look }) => {
  const c = useMemo(
    () => new THREE.CatmullRomCurve3([new THREE.Vector3(-3.3, -2.2, 4.5), new THREE.Vector3(-6.2, 0.2, 4.7), new THREE.Vector3(-4.5, 4.4, 4.9), new THREE.Vector3(2, 3.6, 4.8), new THREE.Vector3(14, -0.6, 3.6)]),
    [],
  );
  return (
    <mesh material={mat("rubber", look)}>
      <tubeGeometry args={[c, 80, 0.25, 12, false]} />
    </mesh>
  );
};

export const RearFrame: React.FC<{ look: Look; glow?: number }> = ({ look, glow = 0 }) => {
  const m = mat("frame", look, { emissive: Math.round(glow * 10) / 10 });
  const geo = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-1.6, -0.6);
    s.lineTo(1.2, -1.5);
    s.lineTo(5.2, -1.9);
    s.lineTo(5.2, 0.5);
    s.quadraticCurveTo(2.6, 0.9, 3.3, 5.0);
    s.lineTo(1.1, 5.6);
    s.quadraticCurveTo(-0.6, 2.2, -1.6, 1.2);
    s.closePath();
    return extrude(s, 0.5, 0.14, 24);
  }, []);
  return (
    <group>
      {[2.72, -8.8].map((z, i) => (
        <group key={z}>
          <mesh geometry={geo} position={[0, 0, z]} material={m} />
          {i === 0 ? null : <Dot at={[0, 0, z]} r={0.9} kind="darkSteel" look={look} />}
        </group>
      ))}
      {[
        [2.72, 1.6],
        [-8.8, -7.5],
      ].map(([z, z2]) => (
        <group key={z}>
          <mesh material={m} position={[20, -3.45, (z + z2 - 3) / 2]} quaternion={quatTo([4.2, -0.7, z], [36, -6.2, z2 - 3])} scale={[1, dist([4.2, -0.7, z], [36, -6.2, z2 - 3]), 1]}>
            <cylinderGeometry args={[1.35, 1.05, 1, 28]} />
          </mesh>
          <mesh material={m} position={mid([2.2, 4.6, z], [20, 58, z2 - 2.4])} quaternion={quatTo([2.2, 4.6, z], [20, 58, z2 - 2.4])} scale={[1, dist([2.2, 4.6, z], [20, 58, z2 - 2.4]), 1]}>
            <cylinderGeometry args={[1.0, 1.0, 1, 28]} />
          </mesh>
        </group>
      ))}
      {/* thru axle */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 3.75]} material={mat("darkSteel", look)}>
        <cylinderGeometry args={[0.95, 0.95, 0.4, 6]} />
      </mesh>
    </group>
  );
};
const dist = (a: V3, b: V3) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
const mid = (a: V3, b: V3): V3 => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
const quatTo = (a: V3, b: V3) => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize());

/** cassette + wheel + chainring + chain */
export const Drive: React.FC<{ look: Look; s: Solved; offset: number; wheel?: boolean; chain?: boolean }> = ({ look, s, offset, wheel = true, chain = true }) => (
  <group>
    <Cassette look={look} cogs={COGS} rotation={s.cog - s.ci * 0.37} />
    {wheel && (
      <group position={[0, 0, -5.6]}>
        <Wheel look={look} rotation={s.cog} />
      </group>
    )}
    {chain && <Chain3D look={look} s={s} offset={offset} />}
    <Chainring teeth={RING_T} look={look} rotation={s.ring} position={[RING[0], RING[1], 0]} />
  </group>
);

/** Alignment gauge: arm on the hanger thread, feeler touching the rim. */
export const Gauge: React.FC<{ look: Look; th: number; ang: number; o: number }> = ({ look, th, ang, o }) => {
  // distance from the bolt axis to the rim circle along the arm direction
  const R = 31;
  const [bx, by] = BOLT;
  const dx = Math.cos(ang);
  const dy = Math.sin(ang);
  const b = bx * dx + by * dy;
  const L = -b + Math.sqrt(b * b - (bx * bx + by * by - R * R));
  const z = 4.6 + (1 - o) * 14;
  return (
    <group position={[0, HINGE_Y, HZ]} rotation={[th, 0, 0]}>
      <group position={[bx, by - HINGE_Y, z - HZ]} rotation={[0, 0, ang]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} material={mat("steel", look)}>
          <cylinderGeometry args={[1.1, 1.1, 2.6, 32]} />
        </mesh>
        <Rod a={[-9, 0, 0.6]} b={[L + 3, 0, 0.6]} r={0.62} kind="steel" look={look} />
        <mesh position={[-7, 0, 0.6]} rotation={[0, 0, Math.PI / 2]} material={mat("frame", look)}>
          <capsuleGeometry args={[1.15, 6, 8, 20]} />
        </mesh>
        <mesh position={[L, 0, 0.6]} material={mat("black", look)}>
          <boxGeometry args={[2.2, 2, 2]} />
        </mesh>
        <Rod a={[L, 0, 0.6]} b={[L, 0, -8.4]} r={0.32} kind="accent" look={look} emissive={0.5} />
        <Dot at={[L, 0, -8.6]} r={0.55} kind="accent" look={look} emissive={0.7} />
      </group>
    </group>
  );
};
