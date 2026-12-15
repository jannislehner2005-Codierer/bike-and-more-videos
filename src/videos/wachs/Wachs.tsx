// Video 2: "Wachs auf geölte Kette?" – mixed toon look.
import { Audio } from "@remotion/media";
import { ThreeCanvas } from "@remotion/three";
import React, { useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import wordsJson from "../../data/wachs.words.json";
import { Cam, CamState, V3, camLerp, ease, orbit, project } from "../../three/camera";
import { MatKind, PostPass, StudioLights, mat } from "../../three/Studio";
import { Chain, Chainring, PITCH, driveSync, linePath, plateShape, Cassette } from "../../three/parts";
import { Captions, ChipSpec, Chips, Word, wordAt } from "../../ui/Overlay";

const words = wordsJson as Word[];
const FPS = 30;
export const WACHS_DURATION = Math.round(42.4 * FPS);
const LOOK = "toon" as const;
const BACKDROP = { top: "#e9ebee", bottom: "#c2c7cf" };
const W = (w: string, n = 0) => wordAt(words, w, n);
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

const T = {
  B: 5.1,
  C: 9.1,
  D: 15.3,
  E: 21.8,
  F: 27.0,
  F2: 29.85,
  G: 32.9,
  end: 42.4,
};

const rnd = (s: number) => {
  const x = Math.sin(s * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

// ------------------------------------------------------------------ chips
const anchor = (f: number, p: V3, dy: number) => {
  const c = camAt(f / FPS);
  const q = project(c, p, 1080, 1920);
  return { x: q.x, y: q.y + dy };
};
const CHIPS: ChipSpec[] = [
  { text: "geölte Kette", from: 0.05, to: T.B - 0.1, x: 0.62, y: 0.35 },
  { text: "Wachs auf\ngeölte Kette?", from: 0.05, to: T.B - 0.1, y: 0.45, variant: "title" },
  { text: "Kurze Antwort: Nein", from: W("Kurze"), to: W("Wachs", 1) - 0.05, y: 0.16 },
  { text: "Wachs haftet nicht auf Öl", from: W("Wachs", 1), to: T.C - 0.05, y: 0.16 },
  { text: "Öl bleibt drin", from: W("Öl", 1), to: W("Und") - 0.05, y: 0.16 },
  { text: "Bolzen", from: W("Bolzen"), to: T.D - 0.05, px: (f) => anchor(f, [-2.54, 0, 0.8], -150) },
  { text: "Rolle", from: W("Rolle."), to: T.D - 0.05, px: (f) => anchor(f, [-2.54 + 1.2, 1.2, 0.8], -110) },
  { text: "+ Dreck", from: W("Dreck."), to: T.D - 0.05, y: 0.16 },
  { text: "Wachs bleibt außen", from: W("Das", 2) + 0.05, to: W("bröckelt") - 0.05, y: 0.16 },
  { text: "Wachs bröckelt ab", from: W("bröckelt"), to: W("verschleißt") - 0.05, y: 0.16 },
  { text: "Mehr Verschleiß", from: W("verschleißt"), to: T.E - 0.05, y: 0.16 },
  { text: "1. Komplett entfetten", from: T.E + 0.05, to: T.F - 0.05, y: 0.16 },
  { text: "Ultraschallbad", from: W("Ultraschallbad."), to: T.F - 0.05, x: 0.5, y: 0.31 },
  { text: "2. Heiß wachsen", from: T.F + 0.05, to: T.G - 0.05, y: 0.16 },
  { text: "Wachs bis ins Gelenk", from: W("zieht"), to: T.G - 0.05, x: 0.5, y: 0.82 },
  { text: "✓ sauber", from: W("saubere,"), to: W("Folge") - 0.05, x: 0.5, y: 0.14 },
  { text: "✓ leise", from: W("leise"), to: W("Folge") - 0.05, x: 0.5, y: 0.2 },
  { text: "✓ hält länger", from: W("deutlich"), to: W("Folge") - 0.05, x: 0.5, y: 0.26 },
  { text: "Folge für mehr\nBike-Technik", from: W("Folge"), to: T.end, y: 0.2, variant: "title" },
];

// ------------------------------------------------------------------ scenes

/** Wax pellets dropping onto the chain, then sliding off (they don't bond). */
const Pellets: React.FC<{ t: number }> = ({ t }) => {
  const items = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => ({
        x: -4.2 + i * 1.35 + rnd(i) * 0.5,
        z: (rnd(i + 9) - 0.5) * 0.4,
        t0: 0.4 + i * 0.42 + rnd(i + 3) * 0.2,
        s: 0.32 + rnd(i + 5) * 0.1,
        side: rnd(i + 7) > 0.5 ? 1 : -1,
      })),
    [],
  );
  return (
    <group>
      {items.map((p, i) => {
        const fall = clamp01((t - p.t0) / 0.55);
        let y = 7 - 6.3 * fall * fall; // lands at y = 0.7 (top of plates)
        let x = p.x;
        let z = p.z;
        let rot = 0;
        // slide off after "Nein" – oily surface, no grip
        const slip = Math.max(0, t - (T.B + 0.4 + i * 0.12));
        if (slip > 0) {
          z += p.side * slip * slip * 2.2;
          y -= slip * slip * 5.5;
          x += slip * 0.6;
          rot = slip * 3 * p.side;
        }
        if (t < p.t0) return null;
        return (
          <mesh key={i} position={[x, y, z]} rotation={[rot, 0, rot * 0.5]} scale={[p.s, p.s * 0.55, p.s]} material={mat("white", LOOK)}>
            <sphereGeometry args={[1, 24, 16]} />
          </mesh>
        );
      })}
    </group>
  );
};

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

/** Ring (annulus) extruded along z. */
const Annulus: React.FC<{ r0: number; r1: number; depth: number; kind: MatKind; z?: number; x?: number }> = ({ r0, r1, depth, kind, z = 0, x = 0 }) => {
  const geo = useMemo(() => {
    const s = new THREE.Shape();
    s.absarc(0, 0, r1, 0, Math.PI * 2, false);
    if (r0 > 0) {
      const h = new THREE.Path();
      h.absarc(0, 0, r0, 0, Math.PI * 2, true);
      s.holes.push(h);
    }
    const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 64 });
    g.translate(0, 0, -depth / 2);
    return g;
  }, [r0, r1, depth]);
  return <mesh geometry={geo} material={mat(kind, LOOK)} position={[x, 0, z]} />;
};

/** End-on cross-section of two chain joints (x4 scale). */
const JointSection: React.FC<{ oil: number; wax: number; grit: number; t: number }> = ({ oil, wax, grit, t }) => {
  const plate = useMemo(() => {
    const g = new THREE.ExtrudeGeometry(plateShape(PITCH, 0.56, 0.43, 0.001), { depth: 0.08, bevelEnabled: false, curveSegments: 48 });
    g.translate(0, 0, -0.04);
    return g;
  }, []);
  const lube: MatKind = wax > 0.5 ? "wax" : "oil";
  const fill = wax > 0 ? wax : oil;
  const grits = useMemo(
    () =>
      Array.from({ length: 30 }, (_, i) => {
        const inside = i < 14;
        const a = rnd(i + 40) * Math.PI * 2;
        const r = inside ? 0.21 + rnd(i + 50) * 0.05 : 0.42 + rnd(i + 60) * 0.25;
        const jx = i % 2 === 0 ? 0 : PITCH;
        return { x: jx + Math.cos(a) * r, y: Math.sin(a) * r, s: inside ? 0.028 + rnd(i) * 0.02 : 0.035 + rnd(i) * 0.03, inside };
      }),
    [],
  );
  const geo = useMemo(() => new THREE.IcosahedronGeometry(1, 0), []);
  return (
    <group scale={4} position={[-PITCH * 2, 0, 0]}>
      <mesh geometry={plate} position={[PITCH / 2, 0, -0.25]} material={mat(oil > 0.5 ? "dirt" : "steel", LOOK)} />
      {[0, PITCH].map((x) => (
        <group key={x}>
          {/* roller */}
          <Annulus r0={0.275} r1={0.39} depth={0.3} kind={oil > 0.5 ? "dirt" : "steel"} x={x} />
          {/* bushing gap: lubricant film */}
          {fill > 0.02 && <Annulus r0={0.19} r1={0.19 + 0.085 * Math.min(1, fill)} depth={0.28} kind={lube} x={x} z={0.005} />}
          {/* pin */}
          <mesh position={[x, 0, 0.02]} rotation={[Math.PI / 2, 0, 0]} material={mat("alu", LOOK)}>
            <cylinderGeometry args={[0.185, 0.185, 0.34, 40]} />
          </mesh>
        </group>
      ))}
      {grits.map((g, i) =>
        i / grits.length < grit ? (
          <mesh key={i} geometry={geo} material={mat(g.inside ? "dirt" : "oil", LOOK)} position={[g.x, g.y + Math.sin(t * 2 + i) * 0.004, 0.16]} scale={g.s} rotation={[i, i * 1.3, 0]} />
        ) : null,
      )}
    </group>
  );
};

/** Wax shell flakes on the outside of the chain (D shot). */
const WaxFlakes: React.FC<{ t: number }> = ({ t }) => {
  const flakes = useMemo(
    () =>
      Array.from({ length: 64 }, (_, i) => ({
        x: -6 + (i / 64) * 12 + rnd(i + 70) * 0.3,
        y: (rnd(i + 80) - 0.5) * 1.1,
        z: i % 2 === 0 ? 0.33 : -0.33,
        s: 0.34 + rnd(i + 90) * 0.2,
        r: rnd(i + 100) * 3,
        t0: W("bröckelt") + rnd(i + 110) * 1.6,
      })),
    [],
  );
  const grow = clamp01((t - (T.D + 0.4)) / 1.2);
  return (
    <group>
      {flakes.map((f, i) => {
        const fall = Math.max(0, t - f.t0);
        return (
          <mesh
            key={i}
            position={[f.x + fall * 0.4, f.y - fall * fall * 6, f.z + Math.sign(f.z) * fall * 1.2]}
            rotation={[f.r + fall * 4, f.r, f.r * 0.5 + fall * 3]}
            scale={[f.s * grow, f.s * 0.8 * grow, 0.05]}
            material={mat("wax", LOOK)}
          >
            <boxGeometry args={[1, 1, 1]} />
          </mesh>
        );
      })}
    </group>
  );
};

const UltrasonicBath: React.FC<{ t: number; chainOffset: number }> = ({ t, chainOffset }) => {
  const path = useMemo(() => linePath([-11, 0], [11, 0]), []);
  const bubbles = useMemo(
    () => Array.from({ length: 40 }, (_, i) => ({ x: (rnd(i + 200) - 0.5) * 24, z: (rnd(i + 210) - 0.5) * 10, ph: rnd(i + 220), s: 0.12 + rnd(i + 230) * 0.2 })),
    [],
  );
  const lower = ease((t - T.E) / 1.6);
  const clean = clamp01((t - (T.E + 2.0)) / 2.5);
  return (
    <group>
      {/* housing */}
      <mesh position={[0, -5.5, 0]} material={mat("white", LOOK)}>
        <boxGeometry args={[32, 11, 16]} />
      </mesh>
      {/* tank walls (hollow) */}
      {[
        { p: [0, 1.5, 7.25], s: [32, 3, 1.5] },
        { p: [0, 1.5, -7.25], s: [32, 3, 1.5] },
        { p: [15.25, 1.5, 0], s: [1.5, 3, 13] },
        { p: [-15.25, 1.5, 0], s: [1.5, 3, 13] },
      ].map((w, i) => (
        <mesh key={i} position={w.p as [number, number, number]} material={mat("white", LOOK)}>
          <boxGeometry args={w.s as [number, number, number]} />
        </mesh>
      ))}
      <mesh position={[0, 0.05, 0]} material={mat("plastic", LOOK)}>
        <boxGeometry args={[29, 0.1, 13]} />
      </mesh>
      {/* control panel */}
      <mesh position={[0, -6, 8.05]} material={mat("plastic", LOOK)}>
        <boxGeometry args={[26, 5, 0.2]} />
      </mesh>
      <mesh position={[-8, -6, 8.2]} material={mat("accent", LOOK, { emissive: 0.5 })}>
        <boxGeometry args={[5, 2, 0.2]} />
      </mesh>
      {[4, 9].map((x) => (
        <mesh key={x} position={[x, -6, 8.5]} rotation={[Math.PI / 2, 0, 0]} material={mat("black", LOOK)}>
          <cylinderGeometry args={[1.2, 1.2, 0.8, 32]} />
        </mesh>
      ))}
      {/* water */}
      <mesh position={[0, 1.25, 0]} material={mat("water", LOOK, { opacity: 0.42 })}>
        <boxGeometry args={[28.9, 2.3, 12.9]} />
      </mesh>
      {/* chain being lowered into the bath */}
      <group position={[0, 9 - 7.8 * lower, 0]} rotation={[0, 0.25, 0]}>
        <Chain path={path} offset={chainOffset} look={LOOK} plate={clean > 0.5 ? "steel" : "dirt"} roller={clean > 0.5 ? "darkSteel" : "oil"} scale={1} />
      </group>
      {/* cavitation bubbles */}
      {bubbles.map((b, i) => {
        const ph = (t * 0.9 + b.ph) % 1;
        if (t < T.E + 1.2) return null;
        return (
          <mesh key={i} position={[b.x, 0.3 + ph * 2.1, b.z]} scale={b.s * (1 - ph * 0.5)} material={mat("white", LOOK)}>
            <sphereGeometry args={[1, 12, 8]} />
          </mesh>
        );
      })}
    </group>
  );
};

const WaxPot: React.FC<{ t: number; chainOffset: number }> = ({ t, chainOffset }) => {
  const path = useMemo(() => linePath([0, -9], [0, 30]), []);
  const dip = ease((t - T.F) / 2.2);
  return (
    <group>
      {/* pot */}
      <mesh position={[0, -6, 0]} material={mat("steel", LOOK)}>
        <cylinderGeometry args={[9, 8.4, 14, 64, 1, true]} />
      </mesh>
      <mesh position={[0, -13, 0]} material={mat("darkSteel", LOOK)}>
        <cylinderGeometry args={[8.4, 8.4, 0.4, 64]} />
      </mesh>
      <mesh position={[0, 1.0, 0]} rotation={[Math.PI / 2, 0, 0]} material={mat("steel", LOOK)}>
        <torusGeometry args={[9, 0.35, 12, 64]} />
      </mesh>
      {/* liquid wax */}
      <mesh position={[0, -1.4, 0]} material={mat("wax", LOOK)}>
        <cylinderGeometry args={[8.9, 8.9, 0.2, 64]} />
      </mesh>
      {/* chain lowered vertically into the wax */}
      <group position={[0, 14 - 12 * dip, 0]}>
        <Chain path={path} offset={chainOffset} look={LOOK} plate="steel" roller="darkSteel" />
      </group>
      {/* wax ripple */}
      {dip > 0.6 && (
        <mesh position={[0, -1.25, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mat("white", LOOK)}>
          <ringGeometry args={[1.0 + ((t * 2) % 1) * 3, 1.2 + ((t * 2) % 1) * 3, 48]} />
        </mesh>
      )}
    </group>
  );
};

const DriveScene: React.FC<{ t: number }> = ({ t }) => {
  const sync = useMemo(() => driveSync([0, 0], 50, [-41, 3], 15), []);
  const crank = -(t - T.G) * 1.2;
  return (
    <group>
      <Chainring teeth={50} look={LOOK} rotation={crank} kind="alu" />
      <group position={[-41, 3, 0]}>
        {/* cog 15 is index 4, which Cassette pre-rotates by 4*0.37 */}
        <Cassette look={LOOK} position={[0, 0, -0.53]} rotation={sync.rear0 + crank * sync.ratio - 4 * 0.37} cogs={[11, 12, 13, 14, 15, 17, 19, 21, 24, 27, 30, 34]} />
      </group>
      <Chain path={sync.path} offset={crank * sync.R1 + sync.phase1} look={LOOK} plate="steel" roller="darkSteel" />
    </group>
  );
};

// ------------------------------------------------------------------ cameras
const camAt = (t: number): CamState => {
  if (t < T.B) return camLerp(orbit([0, 0.3, 0], 13, 28, 20, 34), orbit([0.5, 0.3, 0], 11, 18, 16, 34), ease(t / T.B));
  if (t < T.C) return camLerp(orbit([0.5, 0, 0], 12, 18, 14, 34), orbit([0.8, -0.5, 0], 14, 10, 10, 34), ease((t - T.B) / (T.C - T.B)));
  if (t < T.D) return camLerp({ pos: [-1.6, 0.4, 16], target: [-1.9, 0, 0], fov: 34 }, { pos: [-1.8, 0.3, 12.5], target: [-2.1, 0, 0], fov: 34 }, ease((t - T.C) / (T.D - T.C)));
  if (t < T.E) return camLerp(orbit([0, 0, 0], 12, 22, 14, 34), orbit([0.6, -0.6, 0], 13.5, 8, 8, 34), ease((t - T.D) / (T.E - T.D)));
  if (t < T.F) return camLerp(orbit([0, -3, 0], 92, 0, 34, 34), orbit([0, -1, 0], 74, 14, 40, 34), ease((t - T.E) / (T.F - T.E)));
  if (t < T.F2) return camLerp(orbit([0, 2, 0], 52, 0, 16, 34), orbit([0, 1, 0], 42, 6, 20, 34), ease((t - T.F) / (T.F2 - T.F)));
  if (t < T.G) return camLerp({ pos: [-1.8, 0.4, 13.5], target: [-2.1, 0, 0], fov: 34 }, { pos: [-2.0, 0.3, 11.5], target: [-2.2, 0, 0], fov: 34 }, ease((t - T.F2) / (T.G - T.F2)));
  return camLerp(orbit([-6, 2, 0], 58, 24, 10, 34), orbit([-14, 2, 0], 74, 34, 12, 34), ease((t - T.G) / (T.end - T.G)));
};

export const Wachs: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const t = frame / FPS;
  const cam = camAt(t);
  const chainPath = useMemo(() => linePath([-40, 0], [40, 0]), []);
  const chainOffset = 20 + t * 0.6;

  let scene: React.ReactNode;
  if (t < T.C) {
    scene = (
      <group>
        <Chain path={chainPath} offset={chainOffset} look={LOOK} plate="dirt" roller="oil" position={[-20, 0, 0]} />
        <Pellets t={t} />
      </group>
    );
  } else if (t < T.D) {
    const oil = 1;
    const grit = interpolate(t, [W("Dreck."), W("Dreck.") + 0.8], [0.15, 1], clamp);
    scene = <JointSection oil={oil} wax={0} grit={grit} t={t} />;
  } else if (t < T.E) {
    scene = (
      <group>
        <Chain path={chainPath} offset={chainOffset} look={LOOK} plate="dirt" roller="oil" position={[-20, 0, 0]} />
        <WaxFlakes t={t} />
      </group>
    );
  } else if (t < T.F) {
    scene = <UltrasonicBath t={t} chainOffset={0} />;
  } else if (t < T.F2) {
    scene = <WaxPot t={t} chainOffset={0} />;
  } else if (t < T.G) {
    const wax = interpolate(t, [T.F2 + 0.3, W("Gelenk.")], [0, 1], clamp);
    scene = <JointSection oil={0} wax={wax} grit={0} t={t} />;
  } else {
    scene = <DriveScene t={t} />;
  }

  return (
    <AbsoluteFill>
      <ThreeCanvas width={width} height={height} gl={{ antialias: false }}>
        <Cam state={cam} />
        <StudioLights look={LOOK} />
        {scene}
        <PostPass look={LOOK} backdrop={BACKDROP} />
      </ThreeCanvas>
      <Chips chips={CHIPS} />
      <Captions words={words} y={0.68} />
      <Audio src={staticFile("audio/vo_wachs.wav")} />
      <Audio src={staticFile("audio/music_2.wav")} volume={(f) => interpolate(f, [WACHS_DURATION - 40, WACHS_DURATION], [1, 0], clamp)} />
    </AbsoluteFill>
  );
};
