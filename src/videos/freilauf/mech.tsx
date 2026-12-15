// Freehub ratchet mechanism (front view along the axle = z axis), cm units.
import React, { useMemo } from "react";
import * as THREE from "three";
import { Look, mat } from "../../three/Studio";
import { Pawl, RatchetRing, Spring } from "../../three/parts";

export const R_IN = 2.2;
export const DEPTH = 0.3;
export const R_OUT = 2.95;
export const PIVOT_R = 1.72;
export const PAWL_L = 1.28;
export const PAWL_COUNT = 3;
export const PAWL_ANGLE0 = Math.PI / 2 + 0.15; // first pawl near the top
export const GAP = 0.03;

const TAU = Math.PI * 2;

/** Ratchet pocket radius at angle phi (ring coordinates). */
export const profileR = (phi: number, teeth: number) => {
  const per = TAU / teeth;
  let u = phi / per;
  u = u - Math.floor(u);
  if (u < 0.94) return R_IN + DEPTH * (u / 0.94);
  return R_IN + DEPTH * (1 - (u - 0.94) / 0.06);
};

/** fractional tooth position of pawl tip i, relative to the ring */
export const tipPhase = (i: number, bodyAngle: number, ringAngle: number, teeth: number) => {
  const thetaP = bodyAngle + PAWL_ANGLE0 + (i * TAU) / PAWL_COUNT;
  const delta = Math.atan2(PAWL_L, PIVOT_R);
  const phi = thetaP + delta - ringAngle;
  return phi / (TAU / teeth);
};

export const pawlLift = (i: number, bodyAngle: number, ringAngle: number, teeth: number, maxDrop = 1) => {
  const thetaP = bodyAngle + PAWL_ANGLE0 + (i * TAU) / PAWL_COUNT;
  const delta = Math.atan2(PAWL_L, PIVOT_R);
  const phi = thetaP + delta - ringAngle;
  const prof = profileR(phi, teeth);
  // maxDrop < 1 simulates a sticky/dirty pawl that doesn't fully drop in
  const rTip = Math.min(prof - GAP, R_IN - GAP + DEPTH * maxDrop);
  const s = (rTip * rTip - PIVOT_R * PIVOT_R - PAWL_L * PAWL_L) / (2 * PIVOT_R * PAWL_L);
  return Math.asin(Math.max(-1, Math.min(1, s)));
};

export type MechProps = {
  look: Look;
  teeth: number;
  ringAngle: number;
  bodyAngle: number;
  hlTeeth?: number; // 0..1 accent glow on ring
  hlPawls?: number; // 0..1 accent glow on pawls
  capOpacity?: number; // hub shell end cap (1 = closed)
  capOffset?: number; // cap flies towards the camera (cm)
  dirt?: number; // 0..1 grit particles
  grease?: number; // 0..1 grease blobs
  maxDrop?: number;
};

const Grit: React.FC<{ look: Look; amount: number; ringAngle: number }> = ({ look, amount, ringAngle }) => {
  const pts = useMemo(() => {
    const rnd = (s: number) => {
      const x = Math.sin(s * 127.1) * 43758.5453;
      return x - Math.floor(x);
    };
    return Array.from({ length: 46 }, (_, i) => {
      const a = rnd(i + 1) * TAU;
      const r = R_IN + 0.05 + rnd(i + 11) * 0.25;
      return { a, r, s: 0.05 + rnd(i + 21) * 0.07, z: 0.2 + rnd(i + 31) * 0.8 };
    });
  }, []);
  const geo = useMemo(() => new THREE.IcosahedronGeometry(1, 0), []);
  if (amount <= 0) return null;
  return (
    <group rotation={[0, 0, ringAngle]}>
      {pts.map((p, i) =>
        i / pts.length < amount ? (
          <mesh key={i} geometry={geo} material={mat("dirt", look)} position={[Math.cos(p.a) * p.r, Math.sin(p.a) * p.r, p.z]} scale={p.s} rotation={[i, i * 2, i * 3]} />
        ) : null,
      )}
    </group>
  );
};

export const FreehubMech: React.FC<MechProps> = ({
  look,
  teeth,
  ringAngle,
  bodyAngle,
  hlTeeth = 0,
  hlPawls = 0,
  capOpacity = 0,
  capOffset = 0,
  dirt = 0,
  grease = 0,
  maxDrop = 1,
}) => {
  const q = (x: number) => Math.round(x * 10) / 10;
  return (
    <group>
      {/* hub shell (dark) behind the drive ring */}
      <mesh position={[0, 0, -0.9]} rotation={[Math.PI / 2, 0, 0]} material={mat("plastic", look)}>
        <cylinderGeometry args={[4.4, 4.4, 1.2, 64]} />
      </mesh>
      <mesh position={[0, 0, -0.28]} rotation={[Math.PI / 2, 0, 0]} material={mat("steel", look)}>
        <cylinderGeometry args={[2.7, 2.7, 0.1, 64]} />
      </mesh>
      <mesh position={[0, 0, 0.2]} material={mat("plastic", look)}>
        <torusGeometry args={[3.75, 0.75, 16, 96]} />
      </mesh>
      {/* drive ring with internal teeth */}
      <group position={[0, 0, 0.45]}>
        <RatchetRing teeth={teeth} rIn={R_IN} depth={DEPTH} rOut={R_OUT} thickness={1.3} look={look} rotation={ringAngle} kind={hlTeeth > 0.05 ? "accent" : "steel"} />
      </group>
      {/* freehub body core */}
      <group rotation={[0, 0, bodyAngle]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, -0.1]} material={mat("alu", look)}>
          <cylinderGeometry args={[1.62, 1.62, 1.6, 64]} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.75]} material={mat("darkSteel", look)}>
          <cylinderGeometry args={[0.95, 0.95, 0.3, 48]} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.8]} material={mat("black", look)}>
          <cylinderGeometry args={[0.55, 0.55, 0.4, 32]} />
        </mesh>
      </group>
      {/* pawls + springs */}
      {Array.from({ length: PAWL_COUNT }, (_, i) => {
        const thetaP = bodyAngle + PAWL_ANGLE0 + (i * TAU) / PAWL_COUNT;
        const lift = pawlLift(i, bodyAngle, ringAngle, teeth, maxDrop);
        const pivot = new THREE.Vector3(Math.cos(thetaP) * PIVOT_R, Math.sin(thetaP) * PIVOT_R, 0.45);
        // pawl local +x points along CCW tangent, lift rotates tip outward (towards -angle)
        const baseRot = thetaP + Math.PI / 2 - lift;
        // spring: from body surface to the pawl underside at 0.7 along the pawl
        const under = new THREE.Vector3(0.95, 0.3, 0).applyAxisAngle(new THREE.Vector3(0, 0, 1), baseRot).add(pivot).setZ(0.74);
        const radial = new THREE.Vector3(under.x, under.y, 0).normalize();
        const base = radial.clone().multiplyScalar(1.5).setZ(0.74);
        const len = Math.max(0.05, under.distanceTo(base));
        const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), under.clone().sub(base).normalize());
        return (
          <group key={i}>
            <group position={pivot} rotation={[0, 0, baseRot]}>
              <Pawl look={look} lift={0} emissive={q(hlPawls) * 0.6} />
            </group>
            <group position={base} quaternion={quat}>
              <Spring look={look} length={len} radius={0.17} />
            </group>
            {grease > 0 &&
              [0.15, 0.55, 0.95].map((k, j) => {
                const p = new THREE.Vector3(k, 0.2, 0).applyAxisAngle(new THREE.Vector3(0, 0, 1), baseRot).add(pivot);
                return (
                  <mesh key={j} position={[p.x, p.y, 0.86]} scale={[0.17 * Math.min(1, grease * 1.5), 0.12 * Math.min(1, grease * 1.5), 0.08]} material={mat("accent", look)}>
                    <sphereGeometry args={[1, 18, 12]} />
                  </mesh>
                );
              })}
          </group>
        );
      })}
      <Grit look={look} amount={dirt} ringAngle={ringAngle} />
      {/* end cap that hides the mechanism in the intro */}
      {capOpacity > 0.01 && (
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 1.6 + capOffset]} material={mat("plastic", look)}>
          <cylinderGeometry args={[4.45, 4.45, 0.5, 64]} />
        </mesh>
      )}
    </group>
  );
};

/** World positions of pawl i (pivot, tip, middle) for a given body angle. */
export const pawlPos = (i: number, bodyAngle: number) => {
  const thetaP = bodyAngle + PAWL_ANGLE0 + (i * TAU) / PAWL_COUNT;
  const pivot: [number, number, number] = [Math.cos(thetaP) * PIVOT_R, Math.sin(thetaP) * PIVOT_R, 0.45];
  const delta = Math.atan2(PAWL_L, PIVOT_R);
  const r = Math.hypot(PIVOT_R, PAWL_L);
  const tip: [number, number, number] = [Math.cos(thetaP + delta) * r * 1.02, Math.sin(thetaP + delta) * r * 1.02, 0.8];
  const mid: [number, number, number] = [(pivot[0] + tip[0]) / 2, (pivot[1] + tip[1]) / 2, 0.45];
  return { pivot, tip, mid, theta: thetaP };
};

/** index of the pawl whose middle is closest to the 12 o'clock position */
export const topPawl = (bodyAngle: number) => {
  let best = 0;
  let bd = 1e9;
  for (let i = 0; i < PAWL_COUNT; i++) {
    const p = pawlPos(i, bodyAngle);
    const a = Math.atan2(p.mid[1], p.mid[0]);
    let d = Math.abs(a - Math.PI / 2);
    d = Math.min(d, TAU - d);
    if (d < bd) {
      bd = d;
      best = i;
    }
  }
  return best;
};
