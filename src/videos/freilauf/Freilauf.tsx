// Video 1: "Warum klickt dein Freilauf?" – toon / line-art look.
import { Audio } from "@remotion/media";
import { ThreeCanvas } from "@remotion/three";
import React, { useMemo } from "react";
import { AbsoluteFill, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import wordsJson from "../../data/freilauf.words.json";
import { Cam, CamState, V3, camLerp, ease, orbit, project } from "../../three/camera";
import { PostPass, StudioLights } from "../../three/Studio";
import { Cassette, Chain, Tube, Wheel, beltPath, pitchRadius } from "../../three/parts";
import { Captions, ChipSpec, Chips, Word, wordAt } from "../../ui/Overlay";
import { FreehubMech, GAP, R_IN, DEPTH, PAWL_COUNT, pawlLift, PIVOT_R, PAWL_L, pawlPos, topPawl } from "./mech";

const words = wordsJson as Word[];
const FPS = 30;
export const FREILAUF_DURATION = Math.round(48.6 * FPS);
const LOOK = "toon" as const;
const BACKDROP = { top: "#eef0f2", bottom: "#c4c8ce" };
const D2R = Math.PI / 180;

// ------------------------------------------------------------------ timeline
const W = (w: string, n = 0) => wordAt(words, w, n);
const T = {
  B: 4.7,
  C: 7.45,
  D: 14.25,
  E: 20.3,
  F: 28.1,
  G: 34.75,
  H: 41.35,
  end: 48.6,
};

// Angular velocities (deg/s) of drive ring (= wheel) and freehub body (= cassette)
const ringOmega = (t: number) => {
  if (t < T.C) return 70; // wheel coasting in the intro
  if (t < T.D) return 6;
  if (t < T.E) return 40;
  if (t < T.F) return interpolate(t, [T.E, T.E + 0.6], [40, 24], { extrapolateRight: "clamp" });
  if (t < T.G) return 26;
  if (t < 38.0) return 6; // slipping
  if (t < T.H) return 18;
  return interpolate(t, [T.H, T.end], [80, 45]);
};
const bodyOmega = (t: number) => {
  if (t < T.C) return 0;
  if (t < T.D) return 6;
  if (t < T.E) return 40;
  if (t < T.F) return interpolate(t, [T.E, T.E + 0.35], [40, 0], { extrapolateRight: "clamp" });
  if (t < T.G) return 0;
  if (t < 38.0) return 22; // pedalling but slipping
  return 0;
};

const teethAt = (t: number) => {
  if (t >= T.F && t < T.G) {
    if (t < W("schneller")) return 18;
    if (t < W("heller")) return 36;
    return 54;
  }
  return 24;
};
const maxDropAt = (t: number) => (t >= T.G && t < W("Fett") ? 0.3 : 1);

type State = { ring: number; body: number; clicks: boolean };
const STATES: State[] = (() => {
  const out: State[] = [];
  let ring = 0.62 * ((2 * Math.PI) / 24); // align: pawl tips sit in the deep end of a pocket
  let body = 0;
  // align so the tips start engaged
  const ph = (2 * Math.PI) / 24;
  const delta = Math.atan2(PAWL_L, PIVOT_R);
  const tip0 = Math.PI / 2 + 0.15 + delta;
  ring = tip0 - 0.9 * ph;
  let prevR: number[] = [];
  const n = Math.round(48.6 * FPS) + 2;
  for (let f = 0; f < n; f++) {
    const t = f / FPS;
    if (f > 0) {
      ring += (ringOmega(t) * D2R) / FPS;
      body += (bodyOmega(t) * D2R) / FPS;
    }
    const teeth = teethAt(t);
    const md = maxDropAt(t);
    const rs: number[] = [];
    for (let i = 0; i < PAWL_COUNT; i++) {
      const l = pawlLift(i, body, ring, teeth, md);
      rs.push(Math.sqrt(PIVOT_R * PIVOT_R + PAWL_L * PAWL_L + 2 * PIVOT_R * PAWL_L * Math.sin(l)));
    }
    const click = prevR.length > 0 && rs.some((r, i) => r - prevR[i] > 0.06);
    out.push({ ring, body, clicks: click });
    prevR = rs;
  }
  return out;
})();

const CLICK_FRAMES = STATES.map((s, f) => (s.clicks ? f : -1)).filter((f) => {
  const t = f / FPS;
  return f >= 0 && t < 45.4 && !(t >= T.B && t < T.C);
});

// ------------------------------------------------------------------ chips
const CHIPS: ChipSpec[] = [
  { text: "Warum es klickt", from: 0.05, to: T.B - 0.1, y: 0.47, variant: "title" },
  { text: "Zahnring", from: W("Ring"), to: W("Dazu") - 0.05, y: 0.16 },
  { text: "Sperrklinken", from: W("Haken:"), to: T.D - 0.05, y: 0.16 },
  { text: "Treten: sie greifen", from: T.D + 0.05, to: T.E - 0.05, y: 0.16 },
  { text: "Rollen: sie klicken", from: T.E + 0.1, to: T.F - 0.05, y: 0.16 },
  { text: "Mehr Zähne =\nschneller Eingriff", from: T.F + 0.05, to: T.G - 0.05, y: 0.16, variant: "title" },
  { text: "18 Zähne · alle 20°", from: T.F + 0.05, to: W("schneller") - 0.02, y: 0.83 },
  { text: "36 Zähne · alle 10°", from: W("schneller"), to: W("heller") - 0.02, y: 0.83 },
  { text: "54 Zähne · alle 6,7°", from: W("heller"), to: T.G - 0.05, y: 0.83 },
  { text: "Rau? Rutscht durch?", from: T.G + 0.1, to: W("Dann") - 0.05, y: 0.16 },
  { text: "Fett oder neue Klinken", from: W("Dann"), to: T.H - 0.05, y: 0.16 },
  { text: "Folge für mehr\nBike-Technik", from: W("Folge"), to: T.end, y: 0.2, variant: "title" },
];

// ------------------------------------------------------------------ cameras
const camAt = (t: number): CamState => {
  if (t < T.B) {
    const k = ease((t - 0) / T.B);
    return camLerp(orbit([0, 1, 5], 34, -42, 12, 34), orbit([0, 0.5, 5], 25, -32, 8, 34), k);
  }
  if (t < T.C) {
    const k = ease((t - T.B) / (T.C - T.B));
    return camLerp({ pos: [0, 0, 44], target: [0, 0, 0], fov: 34 }, { pos: [0, 0.2, 19], target: [0, 0.2, 0], fov: 34 }, k);
  }
  if (t < T.D) {
    const k = ease((t - T.C) / (T.D - T.C));
    return camLerp(orbit([0, 0.2, 0], 19, 0, 0, 34), orbit([-0.2, 0.4, 0], 16.5, 8, 6, 34), k);
  }
  if (t < T.E) {
    const k = ease((t - T.D) / (T.E - T.D));
    return camLerp(orbit([0, 0.3, 0], 17.5, 6, 4, 34), orbit([0, 0.3, 0], 15.5, -6, 8, 34), k);
  }
  if (t < T.F) {
    const k = ease((t - T.E) / (T.F - T.E));
    const body = STATES[Math.round(T.E * FPS) + 12].body;
    const m = pawlPos(topPawl(body), body).mid;
    return camLerp(orbit([m[0] * 0.8, m[1] * 0.8, 0.45], 10.5, -4, 4, 34), orbit([m[0] * 0.85, m[1] * 0.85, 0.45], 8.6, -10, 8, 34), k);
  }
  if (t < T.G) {
    const k = ease((t - T.F) / (T.G - T.F));
    return camLerp(orbit([0, 0.3, 0], 18, 0, 0, 34), orbit([0, 0.3, 0], 17, -6, 4, 34), k);
  }
  if (t < T.H) {
    const k = ease((t - T.G) / (T.H - T.G));
    const f0 = Math.round(T.G * FPS);
    const i = topPawl(STATES[f0].body);
    const body = STATES[Math.min(Math.round(t * FPS), STATES.length - 1)].body;
    const m = pawlPos(i, body).mid;
    return camLerp(orbit([m[0] * 0.8, m[1] * 0.8, 0.45], 11.5, 6, 5, 34), orbit([m[0] * 0.8, m[1] * 0.8, 0.45], 10, -4, 8, 34), k);
  }
  const k = ease((t - T.H) / (T.end - T.H));
  return camLerp(orbit([10, 3, 4], 102, 32, 9, 34), orbit([8, 2, 4], 94, 24, 7, 34), k);
};

// ------------------------------------------------------------------ 3D scenes
const CASSETTE_Z = 5.6;
const COG = 15;
const COG_Z = CASSETTE_Z + (11 - 4) * 0.39 - 2.2;

const WheelScene: React.FC<{ wheelAngle: number }> = ({ wheelAngle }) => {
  const path = useMemo(() => beltPath([0, 0], pitchRadius(COG), [41, -1], pitchRadius(50)), []);
  return (
    <group>
      <Wheel look={LOOK} rotation={wheelAngle} />
      <Cassette look={LOOK} position={[0, 0, CASSETTE_Z]} rotation={0} />
      <Chain path={path} offset={0} look={LOOK} position={[0, 0, COG_Z]} plate="steel" roller="darkSteel" />
      {/* stays + dropout */}
      <Tube from={[0, 0, 7.4]} to={[42, -2, 5.5]} r={1.1} r2={1.6} look={LOOK} kind="frame" />
      <Tube from={[0, 0, 7.4]} to={[30, 50, 4.8]} r={0.9} r2={1.1} look={LOOK} kind="frame" />
      <Tube from={[0, 0, -7.4]} to={[42, -2, -5.5]} r={1.1} r2={1.6} look={LOOK} kind="frame" />
      <Tube from={[0, 0, -7.4]} to={[30, 50, -4.8]} r={0.9} r2={1.1} look={LOOK} kind="frame" />
      <mesh position={[0.6, 0.4, 7.4]}>
        <boxGeometry args={[3.2, 3.6, 0.6]} />
        <meshToonMaterial color="#8aa6dc" />
      </mesh>
    </group>
  );
};

export const Freilauf: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const t = frame / FPS;
  const st = STATES[Math.min(frame, STATES.length - 1)];
  const cam = camAt(t);
  const teeth = teethAt(t);
  const inWheel = t < T.B || t >= T.H;
  const capOpacity = t < T.C ? 1 : 0;
  const capOffset = interpolate(t, [6.0, 7.1], [0, 60], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: (x) => x * x * x });

  const hlTeeth = interpolate(t, [W("Ring"), W("Ring") + 0.2, W("Dazu") - 0.3, W("Dazu")], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const hlPawls =
    interpolate(t, [W("Haken:"), W("Haken:") + 0.2, T.D - 0.2, T.D], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) +
    interpolate(t, [W("neue"), W("neue") + 0.2, T.H - 0.2, T.H], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const dirt = t >= T.G && t < T.H ? interpolate(t, [T.G, T.G + 0.6, W("Fett"), W("Fett") + 0.6], [0.4, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 0;
  const grease = t >= T.G && t < T.H ? interpolate(t, [W("Fett"), W("Fett") + 0.5], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 0;

  // "Klick" burst at the top pawl tip
  const klick = W("Klick.");
  const burst = interpolate(t, [klick, klick + 0.45], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const eBody = STATES[Math.round(T.E * FPS) + 12].body;
  const tipWorld: V3 = pawlPos(topPawl(eBody), eBody).tip;
  const bp = project(cam, tipWorld, width, height);

  return (
    <AbsoluteFill>
      <ThreeCanvas width={width} height={height} gl={{ antialias: false }}>
        <Cam state={cam} />
        <StudioLights look={LOOK} />
        {inWheel ? (
          <WheelScene wheelAngle={st.ring} />
        ) : (
          <FreehubMech
            look={LOOK}
            teeth={teeth}
            ringAngle={st.ring}
            bodyAngle={st.body}
            hlTeeth={hlTeeth}
            hlPawls={Math.min(1, hlPawls)}
            capOpacity={capOpacity}
            capOffset={capOffset}
            dirt={dirt}
            grease={grease}
            maxDrop={maxDropAt(t)}
          />
        )}
        <PostPass look={LOOK} backdrop={BACKDROP} />
      </ThreeCanvas>

      {burst > 0 && burst < 1 && (
        <svg width={width} height={height} style={{ position: "absolute", inset: 0 }}>
          {Array.from({ length: 8 }, (_, i) => {
            const a = (i / 8) * Math.PI * 2;
            const r0 = 30 + burst * 90;
            const r1 = r0 + 50 * (1 - burst);
            return (
              <line
                key={i}
                x1={bp.x + Math.cos(a) * r0}
                y1={bp.y + Math.sin(a) * r0}
                x2={bp.x + Math.cos(a) * r1}
                y2={bp.y + Math.sin(a) * r1}
                stroke="#14244b"
                strokeWidth={10}
                strokeLinecap="round"
                opacity={1 - burst}
              />
            );
          })}
        </svg>
      )}

      <Chips chips={CHIPS} />
      <Captions words={words} y={0.68} />

      {/* audio */}
      <Audio src={staticFile("audio/vo_freilauf.wav")} />
      <Audio src={staticFile("audio/music_1.wav")} volume={(f) => interpolate(f, [FREILAUF_DURATION - 45, FREILAUF_DURATION], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })} />
      {CLICK_FRAMES.map((f) => (
        <Sequence key={f} from={f} durationInFrames={4} layout="none">
          <Audio src={staticFile("audio/click.wav")} volume={f / FPS < T.C ? 0.35 : 0.22} />
        </Sequence>
      ))}
      <Sequence from={Math.round(45.55 * FPS)} layout="none">
        <Audio src={staticFile("audio/freehub.wav")} volume={(f) => interpolate(f, [0, 6, 70, 90], [0, 1.6, 1.6, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })} />
      </Sequence>
    </AbsoluteFill>
  );
};

// unused but exported for tooling/inspection
export const FREILAUF_META = { R_IN, DEPTH, GAP };
