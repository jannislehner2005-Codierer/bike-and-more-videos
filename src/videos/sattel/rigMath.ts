// Pure geometry for the bike-fit rig (no React) – units cm, x forward, y up, z = drive side.
export type V2 = [number, number];
export type P3 = [number, number, number];
export const D2R = Math.PI / 180;

export const BIKE = {
  rear: [-41, 7] as V2,
  front: [58, 7] as V2,
  seatAngle: 73.5 * D2R,
  seatTubeLen: 52,
  headTop: [47, 57] as V2,
  headBottom: [51, 43] as V2,
  bar: [57, 59] as V2,
  hoods: [59, 61] as V2,
  crank: 17.25,
  pedalZ: 9.5,
  ground: -27,
};

export const THIGH = 44;
export const SHANK = 43;
export const UPPER_ARM = 31;
export const FOREARM = 31;
export const TORSO = 55;
const MAX_LEG = THIGH + SHANK - 0.05;
const MAX_TOE_DOWN = -24 * D2R;

/** ball of foot / heel relative to the ankle joint (foot frame, sole contact at y=-10) */
export const BALL: V2 = [11, -10];
export const HEEL: V2 = [-5, -10];

export const rot = (v: V2, a: number): V2 => [v[0] * Math.cos(a) - v[1] * Math.sin(a), v[0] * Math.sin(a) + v[1] * Math.cos(a)];
export const add = (a: V2, b: V2): V2 => [a[0] + b[0], a[1] + b[1]];
export const sub = (a: V2, b: V2): V2 => [a[0] - b[0], a[1] - b[1]];
export const scl = (a: V2, k: number): V2 => [a[0] * k, a[1] * k];
export const len = (a: V2) => Math.hypot(a[0], a[1]);
export const mix = (a: V2, b: V2, t: number): V2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

export const seatDir: V2 = [-Math.cos(BIKE.seatAngle), Math.sin(BIKE.seatAngle)];
export const saddleTop = (H: number, sx = 0): V2 => [seatDir[0] * H + sx, seatDir[1] * H];
export const hipFrom = (H: number, sx = 0): V2 => add(saddleTop(H, sx), [2.5, 9]);

/** crank angle alpha: 0 = 12 o'clock, pi/2 = forward (3 o'clock), pi = bottom */
export const pedalPos = (alpha: number): V2 => [Math.sin(alpha) * BIKE.crank, Math.cos(alpha) * BIKE.crank];

/** natural foot pitch (rad, + = toe up) with a little ankling through the stroke */
export const footPitch = (alpha: number, heel: number) => (-12 + 8 * Math.sin(alpha - 0.6)) * D2R * (1 - heel) + 3 * D2R * heel;

export const anklePos = (alpha: number, heel: number, pitch: number): V2 => {
  const contact = mix(rot(BALL, pitch), rot(HEEL, pitch), heel);
  return sub(pedalPos(alpha), contact);
};

export type LegSolve = { hip: V2; knee: V2; ankle: V2; angle: number; pitch: number; drop: number };

/** 2-bone IK (knee forward). Too far: first the toes point down, then the hip drops (pelvis rocks). */
export const solveLeg = (H: number, alpha: number, heel = 0, sx = 0): LegSolve => {
  let hip = hipFrom(H, sx);
  let pitch = footPitch(alpha, heel);
  let ankle = anklePos(alpha, heel, pitch);
  let d = len(sub(ankle, hip));
  if (d > MAX_LEG && heel < 0.5) {
    const at = (e: number) => len(sub(anklePos(alpha, heel, pitch + e), hip));
    let lo = MAX_TOE_DOWN;
    let hi = 0;
    if (at(lo) > MAX_LEG) hi = lo;
    else
      for (let i = 0; i < 30; i++) {
        const m = (lo + hi) / 2;
        if (at(m) > MAX_LEG) hi = m;
        else lo = m;
      }
    pitch += hi;
    ankle = anklePos(alpha, heel, pitch);
    d = len(sub(ankle, hip));
  }
  let drop = 0;
  if (d > MAX_LEG) {
    const u = scl(sub(ankle, hip), 1 / d);
    drop = d - MAX_LEG;
    hip = add(hip, scl(u, drop));
    d = MAX_LEG;
  }
  const u = scl(sub(ankle, hip), 1 / d);
  const a = Math.acos(Math.max(-1, Math.min(1, (THIGH * THIGH + d * d - SHANK * SHANK) / (2 * THIGH * d))));
  const k1 = add(hip, scl(rot(u, a), THIGH));
  const k2 = add(hip, scl(rot(u, -a), THIGH));
  const knee = k1[0] > k2[0] ? k1 : k2;
  const angle = Math.acos(Math.max(-1, Math.min(1, (THIGH * THIGH + SHANK * SHANK - d * d) / (2 * THIGH * SHANK)))) / D2R;
  return { hip, knee, ankle, angle, pitch, drop };
};

/** saddle height giving the requested knee angle with the crank at 6 o'clock */
export const heightForAngle = (deg: number, heel = 0) => {
  let lo = 50;
  let hi = 85;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (solveLeg(mid, Math.PI, heel).angle < deg) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
};

const circleUpper = (c1: V2, r1: number, c2: V2, r2: number): V2 => {
  const d = len(sub(c2, c1));
  const a = (r1 * r1 - r2 * r2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, r1 * r1 - a * a));
  const m = add(c1, scl(sub(c2, c1), a / d));
  const n: V2 = [-(c2[1] - c1[1]) / d, (c2[0] - c1[0]) / d];
  const p1 = add(m, scl(n, h));
  const p2 = sub(m, scl(n, h));
  return p1[1] > p2[1] ? p1 : p2;
};

/** rotate a 3D point about the x axis through `c` */
const rx = (p: P3, phi: number, c: V2): P3 => {
  const y = p[1] - c[1];
  return [p[0], c[1] + y * Math.cos(phi) - p[2] * Math.sin(phi), y * Math.sin(phi) + p[2] * Math.cos(phi)];
};

export type RiderPose = { H: number; alpha: number; heel: number; sx: number };

export type RiderSolve = {
  near: LegSolve;
  far: LegSolve;
  pelvis: V2;
  roll: number;
  shoulder: [P3, P3];
  elbow: [P3, P3];
  hand: [P3, P3];
  chest: P3;
  head: P3;
  lowBack: P3;
};

export const solveRider = (p: RiderPose): RiderSolve => {
  const near = solveLeg(p.H, p.alpha, p.heel, p.sx);
  const far = solveLeg(p.H, p.alpha + Math.PI, p.heel, p.sx);
  const pelvis: V2 = [(near.hip[0] + far.hip[0]) / 2 - 2, (near.hip[1] + far.hip[1]) / 2 + 3];
  // pelvis rolls towards the side whose hip dropped
  const roll = Math.atan2(far.hip[1] - near.hip[1], 2 * BIKE.pedalZ) * 1.4;
  const hand2 = BIKE.hoods;
  const reach = 0.93 * (UPPER_ARM + FOREARM);
  const sh2 = circleUpper(pelvis, TORSO, hand2, reach);
  const phi = roll * 0.45;
  const shoulder: [P3, P3] = [rx([sh2[0], sh2[1], 17], phi, pelvis), rx([sh2[0], sh2[1], -17], phi, pelvis)];
  const hand: [P3, P3] = [
    [hand2[0], hand2[1] + 1, 20.5],
    [hand2[0], hand2[1] + 1, -20.5],
  ];
  const elbow = [0, 1].map((i) => {
    const s = shoulder[i];
    const h = hand[i];
    const s2: V2 = [s[0], s[1]];
    const h2: V2 = [h[0], h[1]];
    const d = Math.min(UPPER_ARM + FOREARM - 0.3, len(sub(h2, s2)));
    const u = scl(sub(h2, s2), 1 / len(sub(h2, s2)));
    const ea = Math.acos(Math.max(-1, Math.min(1, (UPPER_ARM * UPPER_ARM + d * d - FOREARM * FOREARM) / (2 * UPPER_ARM * d))));
    const e2 = add(s2, scl(rot(u, -ea), UPPER_ARM));
    return [e2[0], e2[1], (s[2] + h[2]) / 2 + (i === 0 ? 3 : -3)] as P3;
  }) as [P3, P3];
  const chest = rx([sh2[0], sh2[1], 0], phi, pelvis);
  const tdir = scl(sub(sh2, pelvis), 1 / TORSO);
  const head = rx([sh2[0] + tdir[0] * 12 + 9, sh2[1] + tdir[1] * 12 + 3, 0], phi, pelvis);
  const lowBack = rx([pelvis[0] + tdir[0] * 16 - 9, pelvis[1] + tdir[1] * 16 + 5, 0], phi * 0.5, pelvis);
  return { near, far, pelvis, roll, shoulder, elbow, hand, chest, head, lowBack };
};

// ------------------------------------------------------------ crank timeline
export type CrankKey = { t: number; v: number; snap?: number; a?: number };

/** Hermite keyframes with continuous velocity. `snap` stops the crank at that angle (mod 2pi). */
export const buildCrank = (keys: CrankKey[]) => {
  const ks = keys.map((k) => ({ ...k, a: k.a ?? 0 }));
  for (let i = 1; i < ks.length; i++) {
    const p = ks[i - 1];
    const k = ks[i];
    const dt = k.t - p.t;
    const nat = ((p.v + k.v) / 2) * dt;
    if (k.snap !== undefined) {
      const minD = (p.v * dt) / 3 + 0.05;
      const target = p.a + nat;
      const TAU = Math.PI * 2;
      let best = Infinity;
      for (let m = -3; m < 30; m++) {
        const cand = k.snap + m * TAU;
        if (cand - p.a < minD) continue;
        if (Math.abs(cand - target) < Math.abs(best - target)) best = cand;
      }
      k.a = best;
    } else k.a = p.a + nat;
  }
  return (t: number) => {
    if (t <= ks[0].t) return ks[0].a + ks[0].v * (t - ks[0].t);
    const last = ks[ks.length - 1];
    if (t >= last.t) return last.a + last.v * (t - last.t);
    let i = 1;
    while (ks[i].t < t) i++;
    const p = ks[i - 1];
    const k = ks[i];
    const dt = k.t - p.t;
    const s = (t - p.t) / dt;
    const s2 = s * s;
    const s3 = s2 * s;
    return (2 * s3 - 3 * s2 + 1) * p.a + (s3 - 2 * s2 + s) * dt * p.v + (-2 * s3 + 3 * s2) * k.a + (s3 - s2) * dt * k.v;
  };
};
