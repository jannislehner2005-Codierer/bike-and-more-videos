// Road bike + mannequin rider for the saddle-height video (metal look). Units cm.
import React, { useMemo } from "react";
import * as THREE from "three";
import { Look, MatKind, mat } from "../../three/Studio";
import { Ball, Cassette, Chain, Chainring, Limb, Tube, Wheel, driveSync } from "../../three/parts";
import { BALL, BIKE, LegSolve, P3, RiderSolve, V2, add, pedalPos, rot, saddleTop } from "./rigMath";

const v3 = (p: V2, z: number): P3 => [p[0], p[1], z];
const hl = (on: number, base: MatKind): MatKind => (on > 0.05 ? "accent" : base);
const q = (x: number) => Math.round(x * 20) / 20; // keeps the material cache small
const glow = (on: number) => (on > 0.05 ? q(0.25 + 0.35 * on) : 0);

// ------------------------------------------------------------------ bike

const saddleGeo = () => {
  const s = new THREE.Shape();
  s.moveTo(-13.5, 0.4);
  s.bezierCurveTo(-13.8, 2.8, -7, 3.1, 0, 2.0);
  s.bezierCurveTo(6, 1.2, 11, 1.3, 14, 0.7);
  s.lineTo(14, -0.2);
  s.bezierCurveTo(6, -0.4, -6, -0.9, -13.5, -1.0);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 8, bevelEnabled: true, bevelSize: 1.4, bevelThickness: 2.2, bevelSegments: 6, curveSegments: 32 });
  g.translate(0, 0, -4);
  // narrow nose: taper z towards the front
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const k = x < -4 ? 1 : 1 - Math.min(1, (x + 4) / 18) * 0.68;
    pos.setZ(i, pos.getZ(i) * k);
  }
  g.computeVertexNormals();
  return g;
};

export type BikeHL = { seatpost: number; saddle: number; bar: number; crank: number };

export const Bike: React.FC<{ look: Look; H: number; sx: number; alpha: number; hlx: BikeHL; hideDrive?: boolean }> = ({ look, H, sx, alpha, hlx, hideDrive }) => {
  const st = saddleTop(BIKE.seatTubeLen);
  const sTop = saddleTop(H, sx);
  const sync = useMemo(() => driveSync([0, 0], 50, BIKE.rear, 16), []);
  const sGeo = useMemo(saddleGeo, []);
  const ring = -alpha;
  const wheelRot = ring * (50 / 16);
  const F: MatKind = "frame";
  const barK = hl(hlx.bar, "black");
  const barE = glow(hlx.bar);
  const tubes: [V2, V2, number, number][] = [
    [[0, 0], st, 1.9, 1.6], // seat tube
    [st, BIKE.headTop, 1.7, 1.8], // top tube
    [[0, 0], BIKE.headBottom, 2.4, 2.1], // down tube
    [BIKE.headBottom, BIKE.headTop, 2.1, 2.1], // head tube
  ];
  const fork: V2 = [BIKE.headBottom[0] + 1.2, BIKE.headBottom[1] - 2];
  const drops = useMemo(
    () =>
      [1, -1].map((s) => {
        const z = s * 20.5;
        return new THREE.CatmullRomCurve3([
          new THREE.Vector3(BIKE.bar[0], BIKE.bar[1], s * 20),
          new THREE.Vector3(BIKE.bar[0] + 5, BIKE.bar[1] + 0.5, z),
          new THREE.Vector3(BIKE.bar[0] + 9, BIKE.bar[1] - 4, z),
          new THREE.Vector3(BIKE.bar[0] + 8, BIKE.bar[1] - 11, z),
          new THREE.Vector3(BIKE.bar[0] + 2, BIKE.bar[1] - 14, z),
          new THREE.Vector3(BIKE.bar[0] - 4, BIKE.bar[1] - 14, z),
        ]);
      }),
    [],
  );
  return (
    <group>
      {tubes.map(([a, b, r1, r2], i) => (
        <Tube key={i} from={v3(a, 0)} to={v3(b, 0)} r={r1} r2={r2} look={look} kind={F} />
      ))}
      <Ball at={[0, 0, 0]} r={2.6} look={look} kind={F} />
      <Ball at={v3(st, 0)} r={1.7} look={look} kind={F} />
      {[1, -1].map((s) => (
        <group key={s}>
          <Tube from={[0, -0.5, s * 3]} to={[BIKE.rear[0], BIKE.rear[1], s * 6.4]} r={1.2} r2={0.85} look={look} kind={F} />
          <Tube from={[st[0] + 0.5, st[1] - 3, s * 1.4]} to={[BIKE.rear[0], BIKE.rear[1], s * 6.4]} r={0.95} r2={0.75} look={look} kind={F} />
          <Tube from={[fork[0], fork[1], s * 2.2]} to={[BIKE.front[0], BIKE.front[1], s * 5.4]} r={1.5} r2={0.8} look={look} kind={F} />
        </group>
      ))}
      <Tube from={[fork[0], fork[1] + 1.5, -2.6]} to={[fork[0], fork[1] + 1.5, 2.6]} r={1.6} look={look} kind={F} />
      {/* seatpost + clamp + saddle */}
      <Tube from={v3(saddleTop(BIKE.seatTubeLen - 6), 0)} to={v3(saddleTop(H - 2.5), 0)} r={1.35} look={look} kind={hl(hlx.seatpost, "darkSteel")} />
      <mesh position={v3(saddleTop(H - 2.6), 0)} material={mat("black", look)}>
        <boxGeometry args={[5, 1.8, 3]} />
      </mesh>
      <mesh position={v3(st, 0)} rotation={[0, 0, BIKE.seatAngle - Math.PI / 2]} material={mat("black", look)}>
        <cylinderGeometry args={[2.1, 2.1, 2.2, 24]} />
      </mesh>
      {[1, -1].map((s) => (
        <Tube key={s} from={[sTop[0] - 8, sTop[1] - 2.2, s * 2.2]} to={[sTop[0] + 6, sTop[1] - 2.2, s * 1.6]} r={0.35} look={look} kind="steel" />
      ))}
      <mesh geometry={sGeo} position={[sTop[0] + 1.5, sTop[1] - 1.1, 0]} material={mat(hl(hlx.saddle, "black"), look, { emissive: glow(hlx.saddle) })} />
      {/* stem + drop bar */}
      <Tube from={v3(BIKE.headTop, 0)} to={[BIKE.headTop[0] - 0.6, BIKE.headTop[1] + 2.2, 0]} r={1.9} look={look} kind="black" />
      <Tube from={[BIKE.headTop[0] - 0.8, BIKE.headTop[1] + 1.4, 0]} to={v3(BIKE.bar, 0)} r={1.7} look={look} kind="black" />
      <mesh position={v3(BIKE.bar, 0)} rotation={[Math.PI / 2, 0, 0]} material={mat(barK, look, { emissive: barE })}>
        <cylinderGeometry args={[1.35, 1.35, 41, 24]} />
      </mesh>
      {drops.map((c, i) => {
        const z = (i === 0 ? 1 : -1) * 20.5;
        return (
          <group key={i}>
            <mesh material={mat(barK, look, { emissive: barE })}>
              <tubeGeometry args={[c, 48, 1.3, 16, false]} />
            </mesh>
            <mesh position={[BIKE.hoods[0] + 1, BIKE.hoods[1] - 1.2, z]} rotation={[0, 0, -0.35]} material={mat("black", look)}>
              <capsuleGeometry args={[1.9, 5, 6, 16]} />
            </mesh>
            <Tube from={[BIKE.hoods[0] + 3, BIKE.hoods[1] - 2, z]} to={[BIKE.hoods[0] + 4.5, BIKE.hoods[1] - 13, z]} r={0.7} r2={0.5} look={look} kind="alu" />
          </group>
        );
      })}
      {/* wheels */}
      <group position={[BIKE.rear[0], BIKE.rear[1], 0]}>
        <Wheel look={look} rotation={wheelRot} />
      </group>
      <group position={[BIKE.front[0], BIKE.front[1], 0]}>
        <Wheel look={look} rotation={wheelRot} />
      </group>
      {/* drivetrain: chain stays seated on both sprockets */}
      {!hideDrive && (
        <>
      <group position={[0, 0, 4.6]}>
        <Chainring teeth={50} look={look} rotation={ring} kind="darkSteel" />
        <Chain path={sync.path} offset={ring * sync.R1 + sync.phase1} look={look} plate="steel" roller="darkSteel" />
      </group>
      <group position={[BIKE.rear[0], BIKE.rear[1], 4.6]}>
        <Cassette look={look} position={[0, 0, -0.53]} rotation={sync.rear0 + ring * sync.ratio - 4 * 0.37} cogs={[11, 12, 13, 14, 16, 18, 20, 22, 25, 28, 32, 36]} />
      </group>
        </>
      )}
      {/* cranks + pedals */}
      {[0, 1].map((k) => {
        const p = pedalPos(alpha + k * Math.PI);
        const z = k === 0 ? 6.4 : -6.4;
        const kind: MatKind = k === 0 ? hl(hlx.crank, "black") : "black";
        return (
          <group key={k}>
            <Tube from={[0, 0, z]} to={[p[0], p[1], z]} r={1.4} r2={1.05} look={look} kind={kind} />
            <Ball at={[p[0], p[1], z]} r={1.2} look={look} kind={kind} />
            <mesh position={[p[0], p[1], (k === 0 ? 1 : -1) * BIKE.pedalZ]} material={mat("black", look)}>
              <boxGeometry args={[9, 1.6, 7]} />
            </mesh>
          </group>
        );
      })}
      <mesh rotation={[Math.PI / 2, 0, 0]} material={mat("darkSteel", look)}>
        <cylinderGeometry args={[2.0, 2.0, 13, 32]} />
      </mesh>
    </group>
  );
};

// ------------------------------------------------------------------ rider

const shoeGeo = () => {
  const s = new THREE.Shape();
  s.moveTo(-6.5, -8.9);
  s.lineTo(17, -8.9);
  s.quadraticCurveTo(21, -8.9, 20.6, -6.6);
  s.quadraticCurveTo(19.5, -4.2, 12, -2.6);
  s.lineTo(3, 1.6);
  s.lineTo(-4.5, 2.2);
  s.quadraticCurveTo(-7.6, -1, -6.5, -8.9);
  const g = new THREE.ExtrudeGeometry(s, { depth: 6.5, bevelEnabled: true, bevelSize: 1.2, bevelThickness: 1.4, bevelSegments: 5, curveSegments: 20 });
  g.translate(0, 0, -3.25);
  g.computeVertexNormals();
  return g;
};

const Shoe: React.FC<{ look: Look; leg: LegSolve; z: number; cleat: number }> = ({ look, leg, z, cleat }) => {
  const geo = useMemo(shoeGeo, []);
  return (
    <group position={[leg.ankle[0], leg.ankle[1], z]} rotation={[0, 0, leg.pitch]}>
      <mesh geometry={geo} material={mat("white", look)} />
      <mesh position={[7, -9.45, 0]} material={mat("black", look)}>
        <boxGeometry args={[28, 1.1, 9]} />
      </mesh>
      <mesh position={[BALL[0], -10.3, 0]} material={mat(hl(cleat, "darkSteel"), look, { emissive: glow(cleat) })}>
        <boxGeometry args={[6, 0.9, 6]} />
      </mesh>
    </group>
  );
};

export type RiderHL = { knee: number; kneeBack: number; pelvis: number; back: number; cleat: number };

const GlowBall: React.FC<{ look: Look; at: P3; s: number | [number, number, number]; o: number }> = ({ look, at, s, o }) =>
  o > 0.02 ? (
    <mesh position={at} scale={s} material={mat("accent", look, { emissive: 0.9, opacity: q(0.55 * o) })}>
      <sphereGeometry args={[1, 28, 18]} />
    </mesh>
  ) : null;

export const Rider: React.FC<{ look: Look; r: RiderSolve; hlx: RiderHL }> = ({ look, r, hlx }) => {
  const leg = (s: LegSolve, z: number, near: boolean) => {
    const calf: V2 = [s.knee[0] * 0.68 + s.ankle[0] * 0.32, s.knee[1] * 0.68 + s.ankle[1] * 0.32];
    const shankA = Math.atan2(s.ankle[1] - s.knee[1], s.ankle[0] - s.knee[0]);
    // calf bulges to the back of the shank
    const back = rot([0, -1.7], shankA);
    return (
      <group key={z}>
        <Limb from={v3(s.hip, z)} to={v3(s.knee, z)} r1={7.6} r2={5.6} look={look} kind="shorts" />
        <Limb from={v3(s.knee, z)} to={v3(s.ankle, z)} r1={5.3} r2={3.4} look={look} kind="skin" />
        <mesh position={v3(add(calf, back), z)} rotation={[0, 0, shankA]} scale={[11, 5.6, 5.4]} material={mat("skin", look)}>
          <sphereGeometry args={[1, 24, 16]} />
        </mesh>
        <Shoe look={look} leg={s} z={z} cleat={near ? hlx.cleat : 0} />
      </group>
    );
  };
  const pel = r.pelvis;
  return (
    <group>
      {leg(r.near, BIKE.pedalZ, true)}
      {leg(r.far, -BIKE.pedalZ, false)}
      {/* pelvis (rolls when a hip drops) */}
      <group position={v3(pel, 0)} rotation={[r.roll, 0, 0]}>
        <mesh scale={[13, 10.5, 16]} material={mat("shorts", look)}>
          <sphereGeometry args={[1, 32, 20]} />
        </mesh>
        {/* pelvis tilt indicator (rolls with the pelvis) */}
        {hlx.pelvis > 0.02 && (
          <group position={[-13.5, 2, 0]} scale={[1, 1, q(hlx.pelvis)]}>
            <mesh rotation={[Math.PI / 2, 0, 0]} material={mat("accent", look, { emissive: 0.9 })}>
              <cylinderGeometry args={[1.0, 1.0, 52, 16]} />
            </mesh>
            {[26, -26].map((z) => (
              <mesh key={z} position={[0, 0, z]} material={mat("accent", look, { emissive: 0.9 })}>
                <sphereGeometry args={[2.4, 20, 14]} />
              </mesh>
            ))}
          </group>
        )}
      </group>
      {/* level reference */}
      {hlx.pelvis > 0.02 && (
        <mesh position={[pel[0] - 14, pel[1] + 2, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, q(hlx.pelvis), 1]} material={mat("white", look, { emissive: 0.6 })}>
          <cylinderGeometry args={[0.45, 0.45, 64, 12]} />
        </mesh>
      )}
      {/* torso */}
      <group scale={[1, 1, 1.22]}>
        <Limb from={[pel[0] + 1, pel[1] + 2, 0]} to={[r.chest[0], r.chest[1] - 3, r.chest[2] / 1.22]} r1={12.5} r2={13.5} look={look} kind="jersey" />
      </group>
      <Tube from={r.shoulder[0]} to={r.shoulder[1]} r={6} look={look} kind="jersey" />
      {[0, 1].map((i) => (
        <group key={i}>
          <Ball at={r.shoulder[i]} r={6.2} look={look} kind="jersey" />
          <Limb from={r.shoulder[i]} to={r.elbow[i]} r1={4.8} r2={3.9} look={look} kind="jersey" />
          <Limb from={r.elbow[i]} to={r.hand[i]} r1={3.7} r2={3.0} look={look} kind="skin" />
          <Ball at={r.hand[i]} r={3.6} look={look} kind="black" />
        </group>
      ))}
      {/* neck, head, helmet, glasses */}
      <Limb from={[r.chest[0] + 4, r.chest[1] + 4, r.chest[2]]} to={[r.head[0] - 4, r.head[1] - 5, r.head[2]]} r1={5} r2={4.6} look={look} kind="skin" />
      <mesh position={r.head} scale={[10.5, 11, 9]} material={mat("skin", look)}>
        <sphereGeometry args={[1, 32, 24]} />
      </mesh>
      <mesh position={[r.head[0] - 1.5, r.head[1] + 2.4, r.head[2]]} rotation={[0, 0, 0.18]} scale={[1.38, 0.95, 1.12]} material={mat("white", look)}>
        <sphereGeometry args={[10.4, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2]} />
      </mesh>
      <mesh position={[r.head[0] + 8.2, r.head[1] + 0.8, r.head[2]]} scale={[1.6, 2.2, 9.6]} material={mat("black", look)}>
        <sphereGeometry args={[1, 20, 12]} />
      </mesh>
      {/* highlights */}
      <GlowBall look={look} at={[r.near.knee[0] + 2.5, r.near.knee[1] + 0.5, BIKE.pedalZ + 2.5]} s={6.4 + 1.4 * hlx.knee} o={hlx.knee} />
      <GlowBall look={look} at={[r.near.knee[0] - 4, r.near.knee[1] - 2, BIKE.pedalZ + 2.5]} s={5.8 + 1.2 * hlx.kneeBack} o={hlx.kneeBack} />
      <GlowBall look={look} at={r.lowBack} s={[9, 9, 15]} o={hlx.back} />
    </group>
  );
};

// ------------------------------------------------------------------ overlays in 3D

const legAngles = (leg: LegSolve) => ({
  a1: Math.atan2(leg.hip[1] - leg.knee[1], leg.hip[0] - leg.knee[0]),
  a2: Math.atan2(leg.ankle[1] - leg.knee[1], leg.ankle[0] - leg.knee[0]),
});

/** Accent arc + guide lines showing the knee angle (drawn in front of the leg). */
export const KneeArc: React.FC<{ look: Look; leg: LegSolve; z: number; o: number }> = ({ look, leg, z, o }) => {
  if (o < 0.02) return null;
  const { a1, a2 } = legAngles(leg);
  let start = a2;
  let sweep = a1 - a2;
  while (sweep < 0) sweep += Math.PI * 2;
  if (sweep > Math.PI) {
    start = a1;
    sweep = Math.PI * 2 - sweep;
  }
  const s = 0.6 + 0.4 * o;
  return (
    <group position={[leg.knee[0], leg.knee[1], z]} scale={[s, s, 1]}>
      <mesh rotation={[0, 0, start]} material={mat("accent", look, { emissive: 1 })}>
        <torusGeometry args={[12, 0.75, 12, 72, Math.max(0.01, sweep * o)]} />
      </mesh>
      {[a1, a2].map((a, i) => (
        <mesh key={i} position={[Math.cos(a) * 15, Math.sin(a) * 15, 0]} rotation={[0, 0, a]} material={mat("white", look, { emissive: 0.8 })}>
          <boxGeometry args={[30, 0.55, 0.55]} />
        </mesh>
      ))}
      <mesh material={mat("white", look, { emissive: 0.8 })}>
        <sphereGeometry args={[1.5, 16, 12]} />
      </mesh>
    </group>
  );
};

/** label position for the knee angle: in front of the knee, opposite to the interior bisector */
export const arcLabelPoint = (leg: LegSolve, z: number, dist = 24): P3 => {
  const { a1, a2 } = legAngles(leg);
  const bx = Math.cos(a1) + Math.cos(a2);
  const by = Math.sin(a1) + Math.sin(a2);
  const n = Math.hypot(bx, by) || 1;
  return [leg.knee[0] - (bx / n) * dist, leg.knee[1] - (by / n) * dist, z];
};

/** Accent measuring line BB -> saddle top. */
export const MeasureLine: React.FC<{ look: Look; H: number; o: number }> = ({ look, H, o }) => {
  if (o < 0.02) return null;
  const z = 16;
  const L = H * Math.min(1, o);
  const end = saddleTop(L);
  const m = mat("accent", look, { emissive: 0.7 });
  return (
    <group>
      <mesh position={[end[0] / 2, end[1] / 2, z]} rotation={[0, 0, BIKE.seatAngle - Math.PI / 2]} scale={[1, Math.max(L, 1e-3), 1]} material={m}>
        <cylinderGeometry args={[1.05, 1.05, 1, 20]} />
      </mesh>
      {[[0, 0], end].map((p, i) => (
        <mesh key={i} position={[p[0], p[1], z]} material={m}>
          <sphereGeometry args={[2.3, 20, 14]} />
        </mesh>
      ))}
    </group>
  );
};

/** Motion-capture style markers (bike-fitting analysis). */
export const FitMarkers: React.FC<{ look: Look; r: RiderSolve; o: number }> = ({ look, r, o }) => {
  if (o < 0.02) return null;
  const z = BIKE.pedalZ + 7.5;
  const leg = r.near;
  const toe = add(leg.ankle, rot(BALL, leg.pitch));
  const pts: P3[] = [
    [r.shoulder[0][0], r.shoulder[0][1], r.shoulder[0][2] + 6.5],
    [r.elbow[0][0], r.elbow[0][1], r.elbow[0][2] + 4.5],
    [r.hand[0][0], r.hand[0][1], r.hand[0][2] + 4],
    [leg.hip[0], leg.hip[1], z],
    [leg.knee[0] + 1, leg.knee[1], z],
    [leg.ankle[0], leg.ankle[1], z - 2],
    [toe[0], toe[1] + 2, z - 2],
  ];
  const lines: [number, number][] = [
    [0, 1],
    [1, 2],
    [0, 3],
    [3, 4],
    [4, 5],
    [5, 6],
  ];
  const k = Math.min(1, o * 1.4);
  return (
    <group>
      {lines.map(([a, b], i) => {
        const t = Math.max(0, Math.min(1, o * 1.6 - i * 0.08));
        if (t < 0.02) return null;
        const pa = pts[a];
        const pb = pts[b];
        const pe: P3 = [pa[0] + (pb[0] - pa[0]) * t, pa[1] + (pb[1] - pa[1]) * t, pa[2] + (pb[2] - pa[2]) * t];
        return <Tube key={i} from={pa} to={pe} r={0.65} look={look} kind="white" />;
      })}
      {pts.map((p, i) => (
        <mesh key={i} position={p} scale={2.7 * k} material={mat("accent", look, { emissive: 1 })}>
          <sphereGeometry args={[1, 20, 14]} />
        </mesh>
      ))}
    </group>
  );
};

/** soft contact shadow on an invisible floor */
export const FloorShadow: React.FC = () => {
  const m = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 256;
    const g = c.getContext("2d")!;
    const grd = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    grd.addColorStop(0, "rgba(8,14,28,0.5)");
    grd.addColorStop(0.55, "rgba(8,14,28,0.2)");
    grd.addColorStop(1, "rgba(8,14,28,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, 256, 256);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false });
  }, []);
  return (
    <group position={[8, BIKE.ground + 0.2, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <mesh material={m} scale={[230, 60, 1]}>
        <planeGeometry args={[1, 1]} />
      </mesh>
      {[BIKE.rear[0], BIKE.front[0]].map((x) => (
        <mesh key={x} material={m} position={[x - 8, 0, 0.1]} scale={[34, 14, 1]}>
          <planeGeometry args={[1, 1]} />
        </mesh>
      ))}
    </group>
  );
};
