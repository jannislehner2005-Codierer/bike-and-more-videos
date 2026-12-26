// Procedural bicycle parts. 1 unit = 1 cm for drivetrain parts.
import React, { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { Look, MatKind, mat } from "./Studio";

export const PITCH = 1.27; // 1/2" chain pitch
export const ROLLER_R = 0.39;

// ---------------------------------------------------------------- shapes

/** Figure-8 chain plate outline with two pin holes. */
export const plateShape = (p = PITCH, r = 0.56, waist = 0.43, holeR = 0.19) => {
  const pts: THREE.Vector2[] = [];
  const steps = 64;
  const top = (x: number) => {
    const ax = Math.abs(x);
    if (ax >= p / 2) return Math.sqrt(Math.max(0, r * r - (ax - p / 2) ** 2));
    const t = ax / (p / 2);
    return waist + (r - waist) * (1 - Math.cos(Math.PI * t)) / 2;
  };
  const x0 = -p / 2 - r;
  const x1 = p / 2 + r;
  for (let i = 0; i <= steps; i++) {
    const x = x0 + ((x1 - x0) * i) / steps;
    pts.push(new THREE.Vector2(x, top(x)));
  }
  for (let i = steps; i >= 0; i--) {
    const x = x0 + ((x1 - x0) * i) / steps;
    pts.push(new THREE.Vector2(x, -top(x)));
  }
  const shape = new THREE.Shape(pts);
  for (const cx of [-p / 2, p / 2]) {
    const h = new THREE.Path();
    h.absarc(cx, 0, holeR, 0, Math.PI * 2, true);
    shape.holes.push(h);
  }
  return shape;
};

/** Chain sprocket / chainring profile. */
export const sprocketShape = (
  teeth: number,
  opts: { toothH?: number; boreR?: number; windows?: { n: number; r0: number; r1: number; width: number } } = {},
) => {
  const R = PITCH / (2 * Math.sin(Math.PI / teeth));
  const rr = ROLLER_R * 1.04;
  const toothH = opts.toothH ?? 0.42;
  const halfArc = (Math.PI / teeth) * R;
  const pts: THREE.Vector2[] = [];
  const per = 28;
  for (let k = 0; k < teeth; k++) {
    for (let j = 0; j < per; j++) {
      const phi = (j / per - 0.5) * (2 * Math.PI) / teeth; // angle from seat center
      const x = Math.abs(phi) * R;
      let r: number;
      if (x < rr) r = R - Math.sqrt(rr * rr - x * x);
      else {
        const t = Math.min(1, (x - rr) / (halfArc - rr));
        r = R + toothH * Math.pow(Math.sin((t * Math.PI) / 2), 0.9) - 0.06 * t * t;
      }
      const a = (k * 2 * Math.PI) / teeth + phi;
      pts.push(new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r));
    }
  }
  const shape = new THREE.Shape(pts);
  if (opts.boreR) {
    const h = new THREE.Path();
    h.absarc(0, 0, opts.boreR, 0, Math.PI * 2, true);
    shape.holes.push(h);
  }
  if (opts.windows) {
    const { n, r0, r1, width } = opts.windows;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2 + width / 2 / r1;
      const a1 = ((i + 1) / n) * Math.PI * 2 - width / 2 / r1;
      const h = new THREE.Path();
      h.absarc(0, 0, r1, a0, a1, false);
      h.absarc(0, 0, r0, a1 - (width / 2 / r0 - width / 2 / r1), a0 + (width / 2 / r0 - width / 2 / r1), true);
      h.closePath();
      shape.holes.push(h);
    }
  }
  return { shape, R };
};

export const pitchRadius = (teeth: number) => PITCH / (2 * Math.sin(Math.PI / teeth));

export const extrude = (shape: THREE.Shape, depth: number, bevel = 0.02, curveSegments = 24) => {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments,
  });
  g.translate(0, 0, -depth / 2);
  g.computeVertexNormals();
  return g;
};

// ---------------------------------------------------------------- paths

export type PathSample = { x: number; y: number; angle: number };

export class Path2 {
  pts: THREE.Vector2[];
  cum: number[];
  length: number;
  closed: boolean;
  constructor(pts: THREE.Vector2[], closed: boolean) {
    this.pts = closed ? [...pts, pts[0]] : pts;
    this.closed = closed;
    this.cum = [0];
    for (let i = 1; i < this.pts.length; i++) {
      this.cum.push(this.cum[i - 1] + this.pts[i].distanceTo(this.pts[i - 1]));
    }
    this.length = this.cum[this.cum.length - 1];
  }
  at(s: number): PathSample {
    if (this.closed) s = ((s % this.length) + this.length) % this.length;
    else if (s < 0 || s > this.length) {
      // extrapolate straight beyond the ends of open paths
      const n = this.pts.length;
      const a = s < 0 ? this.pts[0] : this.pts[n - 2];
      const b = s < 0 ? this.pts[1] : this.pts[n - 1];
      const d = b.clone().sub(a).normalize();
      const o = s < 0 ? this.pts[0] : this.pts[n - 1];
      const k = s < 0 ? s : s - this.length;
      return { x: o.x + d.x * k, y: o.y + d.y * k, angle: Math.atan2(d.y, d.x) };
    }
    let lo = 0;
    let hi = this.cum.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (this.cum[mid] <= s) lo = mid;
      else hi = mid;
    }
    const a = this.pts[lo];
    const b = this.pts[hi];
    const seg = this.cum[hi] - this.cum[lo] || 1;
    const t = (s - this.cum[lo]) / seg;
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, angle: Math.atan2(b.y - a.y, b.x - a.x) };
  }
}

/** Closed chain loop around two sprockets (open belt). */
export const beltPath = (c1: [number, number], R1: number, c2: [number, number], R2: number) => {
  const dx = c2[0] - c1[0];
  const dy = c2[1] - c1[1];
  const d = Math.hypot(dx, dy);
  const al = Math.atan2(dy, dx);
  const be = Math.acos((R1 - R2) / d);
  const pts: THREE.Vector2[] = [];
  const arc = (c: [number, number], R: number, a0: number, a1: number, n: number) => {
    for (let i = 0; i <= n; i++) {
      const a = a0 + ((a1 - a0) * i) / n;
      pts.push(new THREE.Vector2(c[0] + Math.cos(a) * R, c[1] + Math.sin(a) * R));
    }
  };
  arc(c1, R1, al + be, al - be + Math.PI * 2, 400);
  arc(c2, R2, al - be, al + be, 200);
  return new Path2(pts, true);
};

export const chainPitch = (path: Path2) => {
  const k = Math.round(path.length / PITCH);
  return path.length / (k % 2 === 0 ? k : k + 1);
};

/**
 * Keeps chain rollers seated on both sprockets. Ring rotation r (rad, CCW+):
 * chain offset = r*R1 + phase1, rear cog rotation = rear0 + r*ratio.
 */
export const driveSync = (c1: [number, number], teeth1: number, c2: [number, number], teeth2: number) => {
  const R1 = pitchRadius(teeth1);
  const R2 = pitchRadius(teeth2);
  const path = beltPath(c1, R1, c2, R2);
  const dx = c2[0] - c1[0];
  const dy = c2[1] - c1[1];
  const al = Math.atan2(dy, dx);
  const a0 = al + Math.acos((R1 - R2) / Math.hypot(dx, dy));
  const step1 = (2 * Math.PI) / teeth1;
  const phase1 = R1 * (Math.ceil(a0 / step1) * step1 - a0);
  const pitch = chainPitch(path);
  const n = Math.round(path.length / pitch);
  const tx = c2[0] + Math.cos(al) * R2;
  const ty = c2[1] + Math.sin(al) * R2;
  let best = 0;
  let bd = Infinity;
  for (let i = 0; i < n; i++) {
    const p = path.at(phase1 + i * pitch);
    const d = Math.hypot(p.x - tx, p.y - ty);
    if (d < bd) {
      bd = d;
      best = i;
    }
  }
  const p = path.at(phase1 + best * pitch);
  const rear0 = Math.atan2(p.y - c2[1], p.x - c2[0]);
  return { path, R1, R2, phase1, rear0, ratio: R1 / R2 };
};

export const linePath = (a: [number, number], b: [number, number]) =>
  new Path2([new THREE.Vector2(...a), new THREE.Vector2(...b)], false);

// ---------------------------------------------------------------- chain

type ChainProps = {
  path: Path2;
  /** distance travelled along the path (animates the chain) */
  offset?: number;
  /** number of rollers; for closed paths derived from length */
  count?: number;
  look: Look;
  plate?: MatKind;
  roller?: MatKind;
  pin?: MatKind;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
  /** optional per-roller jitter (for wax flakes etc. not used) */
  hideOuter?: boolean;
  /** fraction (0..1) of plates cut away to reveal pins/rollers */
};

const tmpM = new THREE.Matrix4();
const tmpQ = new THREE.Quaternion();
const tmpE = new THREE.Euler();
const tmpP = new THREE.Vector3();
const tmpS = new THREE.Vector3(1, 1, 1);

export const Chain: React.FC<ChainProps> = ({
  path,
  offset = 0,
  count,
  look,
  plate = "steel",
  roller = "darkSteel",
  pin = "steel",
  position,
  rotation,
  scale,
  hideOuter,
}) => {
  const n = useMemo(() => {
    if (count) return count;
    const k = Math.round(path.length / PITCH);
    return k % 2 === 0 ? k : k + 1;
  }, [count, path]);
  const pitch = path.closed ? path.length / n : PITCH;

  const geos = useMemo(() => {
    const outer = extrude(plateShape(PITCH, 0.56, 0.43), 0.08, 0.018);
    const inner = extrude(plateShape(PITCH, 0.53, 0.41), 0.08, 0.018);
    const rollerG = new THREE.CylinderGeometry(ROLLER_R, ROLLER_R, 0.32, 24, 1, true);
    rollerG.rotateX(Math.PI / 2);
    const pinG = new THREE.CylinderGeometry(0.185, 0.185, 0.66, 16);
    pinG.rotateX(Math.PI / 2);
    return { outer, inner, rollerG, pinG };
  }, []);

  const outerRef = useRef<THREE.InstancedMesh>(null);
  const innerRef = useRef<THREE.InstancedMesh>(null);
  const rollerRef = useRef<THREE.InstancedMesh>(null);
  const pinRef = useRef<THREE.InstancedMesh>(null);

  const links = path.closed ? n : n - 1;
  const outerCount = Math.ceil(links / 2) * 2;
  const innerCount = Math.ceil(links / 2) * 2;

  useLayoutEffect(() => {
    const pos: PathSample[] = [];
    for (let i = 0; i < n; i++) pos.push(path.at(offset + i * pitch));
    let oi = 0;
    let ii = 0;
    for (let i = 0; i < links; i++) {
      const a = pos[i];
      const b = pos[(i + 1) % n];
      const cx = (a.x + b.x) / 2;
      const cy = (a.y + b.y) / 2;
      const ang = Math.atan2(b.y - a.y, b.x - a.x);
      tmpQ.setFromEuler(tmpE.set(0, 0, ang));
      // parity relative to the chain itself, not the frame, so links keep identity
      const isOuter = i % 2 === 1;
      const zs = isOuter ? [0.245, -0.245] : [0.16, -0.16];
      for (const z of zs) {
        tmpP.set(cx, cy, z);
        tmpM.compose(tmpP, tmpQ, tmpS);
        if (isOuter) outerRef.current?.setMatrixAt(oi++, tmpM);
        else innerRef.current?.setMatrixAt(ii++, tmpM);
      }
    }
    for (let i = 0; i < n; i++) {
      tmpQ.identity();
      tmpP.set(pos[i].x, pos[i].y, 0);
      tmpM.compose(tmpP, tmpQ, tmpS);
      rollerRef.current?.setMatrixAt(i, tmpM);
      pinRef.current?.setMatrixAt(i, tmpM);
    }
    // hide unused instances
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    if (outerRef.current) {
      for (let k = oi; k < outerCount; k++) outerRef.current.setMatrixAt(k, zero);
      outerRef.current.instanceMatrix.needsUpdate = true;
      outerRef.current.computeBoundingSphere();
    }
    if (innerRef.current) {
      for (let k = ii; k < innerCount; k++) innerRef.current.setMatrixAt(k, zero);
      innerRef.current.instanceMatrix.needsUpdate = true;
      innerRef.current.computeBoundingSphere();
    }
    for (const r of [rollerRef, pinRef]) {
      if (r.current) {
        r.current.instanceMatrix.needsUpdate = true;
        r.current.computeBoundingSphere();
      }
    }
  }); // run every render: instanced meshes are recreated when materials change

  return (
    <group position={position} rotation={rotation} scale={scale}>
      {!hideOuter && (
        <instancedMesh ref={outerRef} args={[geos.outer, mat(plate, look), outerCount]} frustumCulled={false} />
      )}
      <instancedMesh ref={innerRef} args={[geos.inner, mat(plate, look), innerCount]} frustumCulled={false} />
      <instancedMesh ref={rollerRef} args={[geos.rollerG, mat(roller, look), n]} frustumCulled={false} />
      <instancedMesh ref={pinRef} args={[geos.pinG, mat(pin, look), n]} frustumCulled={false} />
    </group>
  );
};

// ---------------------------------------------------------------- sprockets

export const Sprocket: React.FC<{
  teeth: number;
  thickness?: number;
  look: Look;
  kind?: MatKind;
  rotation?: number;
  position?: [number, number, number];
  windows?: { n: number; r0: number; r1: number; width: number };
  boreR?: number;
  opacity?: number;
  emissive?: number;
}> = ({ teeth, thickness = 0.2, look, kind = "alu", rotation = 0, position, windows, boreR, opacity, emissive }) => {
  // key on primitives: callers pass a fresh `windows` object every render
  const wKey = windows ? `${windows.n}|${windows.r0}|${windows.r1}|${windows.width}` : "";
  const geo = useMemo(() => {
    const { shape } = sprocketShape(teeth, { windows, boreR });
    return extrude(shape, thickness, 0.03, 48);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [teeth, thickness, wKey, boreR]);
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <mesh geometry={geo} material={mat(kind, look, { opacity, emissive })} rotation={[0, 0, rotation]} position={position} />
  );
};

/** Road chainring with 4 spider windows plus crank spider. */
export const Chainring: React.FC<{
  teeth?: number;
  look: Look;
  rotation?: number;
  position?: [number, number, number];
  kind?: MatKind;
  opacity?: number;
  emissive?: number;
  showRamps?: number; // 0..1 highlight of shifting ramps & pins
}> = ({ teeth = 50, look, rotation = 0, position, kind = "darkSteel", opacity, emissive }) => {
  const R = pitchRadius(teeth);
  return (
    <group position={position} rotation={[0, 0, rotation]}>
      <Sprocket
        teeth={teeth}
        thickness={0.4}
        look={look}
        kind={kind}
        windows={{ n: 4, r0: 5.6, r1: R - 1.3, width: 2.2 }}
        boreR={2.2}
        opacity={opacity}
        emissive={emissive}
      />
    </group>
  );
};

/** Cassette stack (largest cog nearest the spokes = negative z). */
export const Cassette: React.FC<{
  cogs?: number[];
  look: Look;
  rotation?: number;
  position?: [number, number, number];
  kind?: MatKind;
}> = ({ cogs = [11, 12, 13, 14, 15, 17, 19, 21, 24, 27, 30, 34], look, rotation = 0, position, kind = "steel" }) => {
  return (
    <group position={position} rotation={[0, 0, rotation]}>
      {cogs.map((t, i) => (
        <Sprocket
          key={t}
          teeth={t}
          thickness={0.16}
          look={look}
          kind={kind}
          boreR={1.7}
          position={[0, 0, (cogs.length - 1 - i) * 0.39 - 2.2]}
          rotation={i * 0.37}
          windows={t > 20 ? { n: 5, r0: 2.6, r1: pitchRadius(t) - 1.1, width: 0.9 } : undefined}
        />
      ))}
      {/* freehub body core */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, -0.1]} material={mat("darkSteel", look)}>
        <cylinderGeometry args={[1.72, 1.72, 4.9, 32]} />
      </mesh>
    </group>
  );
};

// ---------------------------------------------------------------- freehub internals

/** Hub shell drive ring with internal ratchet teeth (sawtooth). */
export const ratchetShape = (teeth: number, rIn: number, depth: number, rOut: number) => {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, rOut, 0, Math.PI * 2, false);
  const hole = new THREE.Path();
  const per = 10;
  for (let k = 0; k < teeth; k++) {
    for (let j = 0; j <= per; j++) {
      const t = j / per;
      // slow ramp outward then vertical drop -> asymmetric sawtooth
      const r = rIn + depth * t;
      const a = ((k + t * 0.94) * 2 * Math.PI) / teeth;
      if (k === 0 && j === 0) hole.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else hole.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    const a2 = ((k + 1) * 2 * Math.PI) / teeth;
    hole.lineTo(Math.cos(a2) * rIn, Math.sin(a2) * rIn);
  }
  hole.closePath();
  shape.holes.push(hole);
  return shape;
};

export const RatchetRing: React.FC<{
  teeth: number;
  rIn: number;
  depth: number;
  rOut: number;
  thickness: number;
  look: Look;
  rotation: number;
  kind?: MatKind;
}> = ({ teeth, rIn, depth, rOut, thickness, look, rotation, kind = "steel" }) => {
  const geo = useMemo(() => extrude(ratchetShape(teeth, rIn, depth, rOut), thickness, 0.02, 64), [teeth, rIn, depth, rOut, thickness]);
  return <mesh geometry={geo} material={mat(kind, look)} rotation={[0, 0, rotation]} />;
};

/** Pawl: small wedge pivoting at its heel. Local +x = tip direction. */
export const pawlShape = () => {
  // outer edge lies on local y = 0 (heel -> tip), body extends inward (+y)
  const s = new THREE.Shape();
  s.moveTo(-0.3, 0);
  s.lineTo(1.3, 0);
  s.lineTo(1.02, 0.34);
  s.lineTo(-0.28, 0.5);
  s.quadraticCurveTo(-0.62, 0.25, -0.3, 0);
  return s;
};

export const Pawl: React.FC<{ look: Look; lift: number; emissive?: number }> = ({ look, lift, emissive }) => {
  const geo = useMemo(() => extrude(pawlShape(), 0.7, 0.03, 12), []);
  return <mesh geometry={geo} material={mat("brass", look, { emissive })} rotation={[0, 0, lift]} />;
};

/** Little coil spring between body and pawl; compress 0..1. */
export const Spring: React.FC<{ look: Look; length: number; radius?: number }> = ({ look, length, radius = 0.14 }) => {
  const geo = useMemo(() => {
    const turns = 5;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= turns * 24; i++) {
      const t = i / (turns * 24);
      const a = t * turns * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * radius, t, Math.sin(a) * radius));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    return new THREE.TubeGeometry(curve, 160, 0.05, 6, false);
  }, [radius]);
  return <mesh geometry={geo} material={mat("white", look)} scale={[1, length, 1]} />;
};

// ---------------------------------------------------------------- generic helpers

export const Tube: React.FC<{
  from: [number, number, number];
  to: [number, number, number];
  r: number;
  r2?: number;
  look: Look;
  kind: MatKind;
  opacity?: number;
}> = ({ from, to, r, r2, look, kind, opacity }) => {
  const { pos, quat, len } = useMemo(() => {
    const a = new THREE.Vector3(...from);
    const b = new THREE.Vector3(...to);
    const dir = b.clone().sub(a);
    const len = dir.length();
    const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    return { pos: a.add(b).multiplyScalar(0.5), quat, len };
  }, [from, to]);
  return (
    // unit-height geometry scaled to length: no new GPU buffers when the tube moves
    <mesh position={pos} quaternion={quat} scale={[1, Math.max(len, 1e-3), 1]} material={mat(kind, look, { opacity })}>
      <cylinderGeometry args={[r2 ?? r, r, 1, 28]} />
    </mesh>
  );
};

export const Ball: React.FC<{ at: [number, number, number]; r: number; look: Look; kind: MatKind; scale?: [number, number, number] }> = ({
  at,
  r,
  look,
  kind,
  scale,
}) => (
  <mesh position={at} material={mat(kind, look)} scale={scale}>
    <sphereGeometry args={[r, 32, 20]} />
  </mesh>
);

/** Capsule between two points (limb segments). */
export const Limb: React.FC<{
  from: [number, number, number];
  to: [number, number, number];
  r1: number;
  r2: number;
  look: Look;
  kind: MatKind;
}> = ({ from, to, r1, r2, look, kind }) => {
  return (
    <group>
      <Tube from={from} to={to} r={r1} r2={r2} look={look} kind={kind} />
      <Ball at={from} r={r1} look={look} kind={kind} />
      <Ball at={to} r={r2} look={look} kind={kind} />
    </group>
  );
};

// ---------------------------------------------------------------- wheel

/** Rear wheel in cm, axle along z. Rotation about z. */
export const Wheel: React.FC<{
  look: Look;
  rotation: number;
  rimR?: number;
  spokes?: number;
  hubOpacity?: number;
  tire?: boolean;
}> = ({ look, rotation, rimR = 31, spokes = 24, hubOpacity, tire = true }) => {
  const spokeData = useMemo(() => {
    const arr: { from: [number, number, number]; to: [number, number, number] }[] = [];
    for (let i = 0; i < spokes; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const a = (i / spokes) * Math.PI * 2;
      const fa = a + side * 0.18; // tangential lacing
      const flangeR = 2.6;
      arr.push({
        from: [Math.cos(fa) * flangeR, Math.sin(fa) * flangeR, side * 2.6],
        to: [Math.cos(a) * (rimR - 1.2), Math.sin(a) * (rimR - 1.2), side * 0.25],
      });
    }
    return arr;
  }, [spokes, rimR]);
  return (
    <group rotation={[0, 0, rotation]}>
      {/* rim */}
      <mesh material={mat("alu", look)}>
        <torusGeometry args={[rimR, 1.0, 16, 160]} />
      </mesh>
      {tire && (
        <mesh material={mat("rubber", look)}>
          <torusGeometry args={[rimR + 1.6, 1.35, 20, 160]} />
        </mesh>
      )}
      {spokeData.map((s, i) => (
        <Tube key={i} from={s.from} to={s.to} r={0.11} look={look} kind="black" />
      ))}
      {/* hub shell + flanges */}
      <mesh rotation={[Math.PI / 2, 0, 0]} material={mat("darkSteel", look, { opacity: hubOpacity })}>
        <cylinderGeometry args={[1.5, 1.5, 6.4, 32]} />
      </mesh>
      {[-2.6, 2.6].map((z) => (
        <mesh key={z} position={[0, 0, z]} rotation={[Math.PI / 2, 0, 0]} material={mat("darkSteel", look, { opacity: hubOpacity })}>
          <cylinderGeometry args={[3.0, 3.0, 0.4, 32]} />
        </mesh>
      ))}
      {/* axle */}
      <mesh rotation={[Math.PI / 2, 0, 0]} material={mat("black", look)}>
        <cylinderGeometry args={[0.6, 0.6, 14, 16]} />
      </mesh>
    </group>
  );
};
