// Video 3: "Knieschmerzen? Sattelhöhe!" – realistic metal look (like reference v1).
import { Audio } from "@remotion/media";
import { ThreeCanvas } from "@remotion/three";
import React from "react";
import { AbsoluteFill, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import wordsJson from "../../data/sattel.words.json";
import { Cam, CamState, V3, camLerp, ease, orbit, project } from "../../three/camera";
import { PostPass, StudioLights } from "../../three/Studio";
import { Captions, Chip, ChipSpec, Chips, Word, wordAt } from "../../ui/Overlay";
import { Bike, FitMarkers, FloorShadow, KneeArc, MeasureLine, Rider, arcLabelPoint } from "./rig";
import { BIKE, P3, RiderPose, buildCrank, heightForAngle, saddleTop, solveRider } from "./rigMath";

const words = wordsJson as Word[];
const FPS = 30;
const END = 46.2;
export const SATTEL_DURATION = Math.round(END * FPS);
const LOOK = "metal" as const;
const BACKDROP = { top: "#c3c8cf", bottom: "#1a2536" };
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const W = (w: string, n = 0) => wordAt(words, w, n);
const PI = Math.PI;

// ------------------------------------------------------------------ timeline
const T = { B: W("Ist"), C: W("Ist", 1), D: W("Ideal"), E: W("Schnell-Check:"), F: W("Für"), G: W("Folge") };

const H_LOW = heightForAngle(115);
const H_IDEAL = heightForAngle(148);
const H_HIGH = H_IDEAL + 9;
const H_HOOK = H_LOW + 3.5;

/** 0..1..0 envelope */
const bump = (t: number, a: number, b: number, c: number, d: number) => interpolate(t, [a, b, c, d], [0, 1, 1, 0], clamp);
const step = (t: number, a: number, b: number) => ease((t - a) / (b - a));

const heightAt = (t: number) => {
  const bob = 1.5 * Math.sin((2 * PI * (t - 3.35)) / 0.9) * bump(t, 3.3, 3.5, 4.4, 4.6);
  let h = H_HOOK + bob;
  h += (H_LOW - H_HOOK) * step(t, T.B, T.B + 1.25);
  h += (H_HIGH - H_LOW) * step(t, T.C, T.C + 1.25);
  h += (H_IDEAL - H_HIGH) * step(t, T.D, T.D + 1.3);
  return h;
};

const crank = buildCrank([
  { t: 0, v: 7.2, a: 0.9 },
  { t: 6.3, v: 7.2 },
  { t: 7.4, v: 4.6 },
  { t: 8.55, v: 0, snap: PI },
  { t: 10.95, v: 0 },
  { t: 11.9, v: 5.2 },
  { t: 13.3, v: 4.4 },
  { t: 15.2, v: 0, snap: PI },
  { t: 16.05, v: 0 },
  { t: 16.85, v: 6.6 },
  { t: 20.6, v: 6.6 },
  { t: 22.7, v: 5.0 },
  { t: 24.05, v: 0, snap: PI },
  { t: 27.95, v: 0 },
  { t: 29.45, v: 0, snap: PI / 2 },
  { t: 30.5, v: 0 },
  { t: 31.55, v: 0, snap: PI },
  { t: 34.95, v: 0 },
  { t: 36.0, v: 5.6 },
  { t: 47, v: 5.6 },
]);

const heelAt = (t: number) => step(t, 29.5, 30.3) * (1 - step(t, 35.0, 35.9));
const sxAt = (t: number) => 1.8 * Math.sin((2 * PI * (t - 37.4)) / 1.6) * bump(t, 37.4, 37.6, 38.8, 39.0);

const poseAt = (t: number): RiderPose => ({ H: heightAt(t), alpha: crank(t), heel: heelAt(t), sx: sxAt(t) });

// knee-angle arc windows
const ARCS: { a: number; b: number; label?: string }[] = [
  { a: 8.6, b: 10.95 },
  { a: 15.25, b: 16.05 },
  { a: 24.1, b: 27.95 },
  { a: 31.6, b: 34.95, label: "gestreckt ✓" },
];
const arcAt = (t: number) => {
  for (const w of ARCS) {
    const o = bump(t, w.a, w.a + 0.45, w.b - 0.2, w.b);
    if (o > 0) return { o, w };
  }
  return null;
};
const measureAt = (t: number) => {
  for (const [a, b] of [
    [5.0, 7.4],
    [T.C, 14.4],
    [T.D, 21.9],
  ]) {
    if (t >= a && t <= b + 0.35) return Math.min(ease((t - a) / 0.45), 1 - ease((t - b) / 0.35));
  }
  return 0;
};

// ------------------------------------------------------------------ camera
const FAR = { near: 3, far: 3000 };
const K = (t: number, target: V3, d: number, az: number, el: number) => ({ t, c: { ...orbit(target, d, az, el, 32), ...FAR } });
const CAMS = [
  K(0, [8, 36, 0], 470, 38, 8),
  K(3.1, [6, 36, 0], 450, 28, 7),
  K(4.3, [-14, 40, 0], 340, 18, 6),
  K(5.3, [-6, 30, 0], 460, 6, 4),
  K(7.6, [-2, 26, 0], 400, 4, 3),
  K(9.2, [6, 26, 0], 320, 8, 3),
  K(11.4, [4, 26, 0], 330, 10, 3),
  K(12.8, [0, 28, 0], 420, 2, 4),
  K(14.4, [0, 30, 0], 410, -4, 4),
  K(15.9, [-4, 30, 0], 370, -8, 5),
  K(17.0, [-22, 46, 0], 360, -62, 14),
  K(18.3, [-20, 44, 0], 350, -58, 13),
  K(19.2, [-8, 34, 0], 390, -20, 6),
  K(20.5, [-4, 30, 0], 440, 8, 4),
  K(22.6, [0, 26, 0], 420, 10, 4),
  K(24.2, [4, 24, 0], 330, 8, 3),
  K(27.9, [6, 24, 0], 300, 6, 3),
  K(29.3, [12, -6, 0], 210, 22, 8),
  K(31.4, [4, -6, 0], 240, 14, 6),
  K(32.6, [-2, 24, 0], 370, 8, 4),
  K(34.9, [0, 26, 0], 390, 8, 4),
  K(36.4, [8, 28, 0], 600, 32, 10),
  K(40.1, [8, 28, 0], 580, 18, 8),
  K(41.3, [6, 28, 0], 560, 3, 4),
  K(42.6, [6, 28, 0], 560, 0, 4),
  K(END, [8, 28, 0], 600, -14, 6),
];
const camAt = (t: number): CamState => {
  if (t <= CAMS[0].t) return CAMS[0].c;
  for (let i = 1; i < CAMS.length; i++) {
    if (t <= CAMS[i].t) return camLerp(CAMS[i - 1].c, CAMS[i].c, ease((t - CAMS[i - 1].t) / (CAMS[i].t - CAMS[i - 1].t)));
  }
  return CAMS[CAMS.length - 1].c;
};

// ------------------------------------------------------------------ chips
const VW = 1080;
const VH = 1920;
/** project a time-dependent 3D point to a chip position (kept out of the caption zone) */
const at =
  (p: (t: number) => P3, dx = 0, dy = 0) =>
  (f: number) => {
    const t = f / FPS;
    const q = project(camAt(t), p(t), VW, VH);
    return { x: Math.max(0.2 * VW, Math.min(0.8 * VW, q.x + dx)), y: Math.max(0.235 * VH, Math.min(0.6 * VH, q.y + dy)) };
  };
const rider = (t: number) => solveRider(poseAt(t));
const saddlePt = (t: number): P3 => {
  const s = saddleTop(heightAt(t), sxAt(t));
  return [s[0], s[1] + 4, 0];
};

const CHIPS: ChipSpec[] = [
  { text: "Knieschmerzen\nnach der Ausfahrt?", from: 0.05, to: 3.2, y: 0.45, variant: "title" },
  { text: "1–2 cm", from: W("ein,"), to: 4.6, px: at(saddlePt, -40, -110) },
  { text: "Sattelhöhe", from: W("Sattelhöhe."), to: T.B - 0.05, px: at((t) => [...saddleTop(heightAt(t) * 0.55), 16] as P3, -190, 0) },
  { text: "Sattel zu tief", from: T.B, to: T.C - 0.08, y: 0.15 },
  { text: "Druck aufs Knie", from: W("Kniescheibe"), to: 11.45, px: at((t) => [...rider(t).near.knee, BIKE.pedalZ] as P3, 60, -150) },
  { text: "Kraft geht verloren", from: W("verschenkst"), to: T.C - 0.08, px: at(() => [0, -30, 0], 0, 120) },
  { text: "Sattel zu hoch", from: T.C, to: T.D - 0.08, y: 0.15 },
  { text: "Becken kippt", from: W("Becken"), to: 18.35, px: at((t) => [...rider(t).pelvis, 0] as P3, 0, -170) },
  { text: "Kniekehle", from: W("Kniekehle"), to: T.D - 0.1, px: at((t) => [...rider(t).near.knee, BIKE.pedalZ] as P3, 170, 40) },
  { text: "Rücken", from: W("Rücken"), to: T.D - 0.1, px: at((t) => rider(t).lowBack, -120, -110) },
  { text: "Ideal", from: T.D, to: W("hundertfünfundvierzig") - 0.08, y: 0.15 },
  { text: "Kurbel unten", from: W("Kurbel"), to: 24.75, px: at(() => [0, -30, 0], 0, 130) },
  { text: "145–150°", from: W("hundertfünfundvierzig"), to: T.E - 0.08, y: 0.16, variant: "title" },
  { text: "Schnell-Check", from: T.E, to: T.F - 0.1, y: 0.16, variant: "title" },
  { text: "Ferse aufs Pedal", from: W("Ferse"), to: W("Kurbel", 1) - 0.05, px: at((t) => [...rider(t).near.ankle, BIKE.pedalZ] as P3, 40, -210) },
  { text: "Kurbel nach unten", from: W("Kurbel", 1), to: 32.0, px: at(() => [0, -30, 0], 0, 120) },
  { text: "Feinschliff", from: T.F, to: W("Genau") - 0.08, y: 0.15 },
  { text: "Sattelposition", from: W("Sattelposition,"), to: W("Genau") - 0.08, px: at(saddlePt, -60, -120) },
  { text: "Lenker", from: W("Lenker"), to: W("Genau") - 0.08, px: at(() => [BIKE.bar[0], BIKE.bar[1], 0], 40, -120) },
  { text: "Cleats", from: W("Cleats."), to: W("Genau") - 0.08, px: at((t) => [...rider(t).near.ankle, BIKE.pedalZ] as P3, 30, 120) },
  { text: "Bike-Fitting", from: W("Genau"), to: T.G - 0.08, y: 0.16, variant: "title" },
  { text: "Folge für mehr\nBike-Technik", from: T.G, to: END, y: 0.2, variant: "title" },
];

// ------------------------------------------------------------------ composition
export const Sattel: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const t = frame / FPS;
  const cam = camAt(t);
  const pose = poseAt(t);
  const r = solveRider(pose);

  const hookPulse = 0.75 + 0.25 * Math.sin(2 * PI * 2.2 * t);
  const hlKnee = bump(t, 0.25, 0.55, 1.8, 2.2) * hookPulse + bump(t, 10.1, 10.35, 11.3, 11.7);
  const hlx = {
    knee: Math.min(1, hlKnee),
    kneeBack: bump(t, W("Kniekehle"), W("Kniekehle") + 0.25, T.D - 0.3, T.D),
    pelvis: bump(t, W("Becken"), W("Becken") + 0.25, 18.2, 18.45),
    back: bump(t, W("Rücken"), W("Rücken") + 0.25, T.D - 0.3, T.D),
    cleat: bump(t, W("Cleats."), W("Cleats.") + 0.15, 40.1, 40.3),
  };
  const bikeHl = {
    seatpost: Math.min(1, bump(t, 3.3, 3.5, 4.5, 4.7) + bump(t, 5.0, 5.2, 7.3, 7.5) + bump(t, T.C, T.C + 0.15, 14.3, 14.5) + bump(t, T.D, T.D + 0.15, 21.8, 22.0)),
    saddle: bump(t, W("Sattelposition,"), W("Sattelposition,") + 0.15, 40.1, 40.3),
    bar: bump(t, W("Lenker"), W("Lenker") + 0.15, 40.1, 40.3),
    crank: bump(t, 22.9, 23.1, 24.5, 24.8),
  };
  const arc = arcAt(t);
  const markers = interpolate(t, [W("Genau"), W("Genau") + 0.9], [0, 1], clamp) * interpolate(t, [T.G + 0.2, T.G + 0.8], [1, 0], clamp);

  let angleChip: ChipSpec | null = null;
  if (arc) {
    const lp = project(cam, arcLabelPoint(r.near, BIKE.pedalZ + 7, 26), width, height);
    angleChip = {
      text: arc.w.label ?? `${Math.round(r.near.angle)}°`,
      from: arc.w.a + 0.25,
      to: arc.w.b - 0.15,
      px: () => ({ x: Math.max(0.18 * width, Math.min(0.82 * width, lp.x + 70)), y: Math.max(0.235 * height, Math.min(0.6 * height, lp.y)) }),
    };
  }

  return (
    <AbsoluteFill>
      <ThreeCanvas width={width} height={height} gl={{ antialias: false }}>
        <Cam state={cam} />
        <StudioLights look={LOOK} />
        <FloorShadow />
        <Bike look={LOOK} H={pose.H} sx={pose.sx} alpha={pose.alpha} hlx={bikeHl} />
        <Rider look={LOOK} r={r} hlx={hlx} />
        <MeasureLine look={LOOK} H={pose.H} o={measureAt(t)} />
        {arc && <KneeArc look={LOOK} leg={r.near} z={BIKE.pedalZ + 7} o={arc.o} />}
        <FitMarkers look={LOOK} r={r} o={markers} />
        <PostPass look={LOOK} backdrop={BACKDROP} />
      </ThreeCanvas>

      <Chips chips={CHIPS} />
      {angleChip && (
        <AbsoluteFill style={{ pointerEvents: "none" }}>
          <Chip spec={angleChip} />
        </AbsoluteFill>
      )}
      <Captions words={words} y={0.68} />

      <Audio src={staticFile("audio/vo_sattel.wav")} />
      <Audio src={staticFile("audio/music_3.wav")} volume={(f) => interpolate(f, [SATTEL_DURATION - 45, SATTEL_DURATION], [1, 0], clamp)} />
    </AbsoluteFill>
  );
};
