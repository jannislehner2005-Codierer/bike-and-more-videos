// "Schaltung rattert? Das Schaltauge!" – metal look, real derailleur with 3D chain path.
import { ThreeCanvas } from "@remotion/three";
import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import wordsJson from "../../data/schaltauge.words.json";
import { Cam, V3, ease } from "../../three/camera";
import { FPS, METAL_BG, Rod, Dot, Sfx, Shadow, VH, VW, Voice, anchor, camTrack, key, q, step, win } from "../../three/kit";
import { Sprocket } from "../../three/parts";
import { PostPass, StudioLights } from "../../three/Studio";
import { Captions, ChipSpec, Chips, Word, wordAt } from "../../ui/Overlay";
import { Bike, FloorShadow } from "../sattel/rig";
import { BIKE } from "../sattel/rigMath";
import { BOLT, COGS, Cable, Derailleur, Drive, Gauge, HZ, Hanger, RearFrame, cogR, cogZ, guidePos, solveDrive, tensionPos, tilt } from "./rig";

const words = wordsJson as Word[];
const W = (w: string, n = 0) => wordAt(words, w, n);
const END = 45.0;
export const SCHALTAUGE_DURATION = Math.round(END * FPS);
const LOOK = "metal" as const;
const D = Math.PI / 180;

const T = {
  teil: W("Schuld"),
  daran: W("Daran"),
  weich: W("Und", 0),
  kippt: W("Kippt"),
  rahmen: W("und", 1) , // "und der teure Rahmen"
  schief: W("Doch"),
  zwoelf: W("Bei"),
  schon: W("Schon"),
  test: W("Der", 1),
  beide: W("Beide"),
  zug: W("Stehen", 1),
  lehre: W("In"),
  tausch: W("oder", 1),
  end: W("Folge"),
};
T.rahmen = W("teure") - 0.3;
const BENT = 11 * D;

// ------------------------------------------------------------------ state
const thAt = (t: number) => {
  if (t < T.teil) return 7 * D;
  if (t < T.weich) return 0;
  if (t < T.kippt) return 13 * D * Math.sin(((t - T.weich - 0.3) / 1.5) * Math.PI * 2) * win(t, T.weich + 0.3, T.kippt, 0.3) * 0.9;
  if (t < T.rahmen) return 0;
  if (t < T.schief) return BENT * step(t, T.rahmen + 0.1, T.rahmen + 0.6);
  if (t < T.test) return BENT;
  if (t < T.beide) return BENT;
  if (t < T.zug) return BENT * (1 - step(t, T.beide - 0.1, T.beide + 0.7));
  if (t < T.lehre) return BENT * step(t, T.zug - 0.05, T.zug + 0.5);
  if (t < T.tausch) return BENT * (1 - step(t, W("gerichtet,") - 0.7, W("gerichtet,") + 0.35));
  return 0;
};
/** chain travel (cm) = integral of a piecewise speed */
const V = 12; // < half a spoke/tooth pitch per frame, otherwise the wheel strobes
const offAt = (t: number) => V * t;
/** the shifting chain hunts sideways when the hanger is bent */
const rattle = (t: number) => {
  const o = win(t, -1, T.teil + 0.1, 0.1) + win(t, T.schon + 0.6, T.test, 0.2) + win(t, T.zug + 0.4, T.lehre, 0.2) * 0.8;
  return o * (0.07 * Math.sin(t * 61) + 0.05 * Math.sin(t * 97 + 1));
};
const cogAt = (t: number) => {
  const j = W("springt.");
  const hook = step(t, 1.15, 1.22) - step(t, 1.75, 1.82);
  return 6 + hook + (step(t, j, j + 0.07) - step(t, j + 0.42, j + 0.5));
};
const falls = (t: number) => {
  const hit = W("um,") + 0.12;
  const a = Math.min(1, Math.max(0, (t - T.kippt - 0.1) / (hit - T.kippt - 0.1)));
  const b = t > hit ? 3.5 * Math.abs(Math.sin((t - hit) * 9)) * Math.exp(-(t - hit) * 5) : 0;
  return (72 * a * a - b) * D;
};
const HIT = W("um,") + 0.12;

// ------------------------------------------------------------------ camera
const G = guidePos(6);
const TN = tensionPos(6);
const camAt = camTrack([
  key(0, [0.5, -5, 1], 62, 28, 6),
  key(3.05, [0.2, -5, 1], 50, 16, 4),
  key(T.teil, [0.2, -4, 2], 48, 30, 5, 32, true),
  key(W("das") - 0.1, [-0.2, -2.6, 3.2], 24, 36, 8),
  key(T.daran - 0.1, [-0.2, -2.4, 3.2], 21, 24, 6),
  key(T.daran + 0.9, [0.6, -6.2, 2], 48, 30, 4),
  key(T.weich - 0.05, [0.6, -6.2, 2], 45, 38, 4),
  key(T.weich, [0, -3.6, 3.2], 27, -62, 6, 32, true),
  key(T.kippt - 0.04, [0, -3.6, 3.2], 25, -50, 8),
  key(T.kippt, [8, 8, 0], 540, 40, 10, 32, true),
  key(T.kippt + 0.5, [8, 4, 8], 540, 38, 12),
  key(HIT, [8, -40, 38], 530, 32, 24),
  key(T.rahmen - 0.03, [4, -40, 38], 470, 28, 27),
  key(T.rahmen, [1, -4.4, 2.6], 34, -58, 8, 32, true),
  key(T.schief - 0.03, [1, -4.4, 2.6], 31, -48, 10),
  key(T.schief, [0, -7.5, 1.2], 58, -86, 2, 32, true),
  key(T.zwoelf - 0.03, [0, -7.5, 1.2], 53, -90, 0),
  key(T.zwoelf, [-5, -0.4, -1.0], 30, -100, 24, 32, true),
  key(T.schon - 0.03, [-6.6, -0.2, -1.4], 15, -93, 24),
  key(T.schon, [0, -4.5, 0.4], 50, -66, 6, 32, true),
  key(T.test - 0.03, [0, -4, 0.2], 40, -52, 8),
  key(T.test, [0, 3, 0], 190, -58, 8, 32, true),
  key(T.beide - 0.1, [0, -7.5, 1], 60, -90, 1),
  key(T.zug, [0, -7.5, 1], 54, -90, 0),
  key(T.lehre - 0.03, [0, -7.5, 1], 51, -89, 1),
  key(T.lehre, [0, -9, 0], 235, 48, 8, 32, true),
  key(T.tausch - 0.03, [0, -9, 0], 225, 20, 6),
  key(T.tausch, [0, -2.8, 3.4], 30, 34, 8, 32, true),
  key(T.end - 0.03, [0, -2.8, 3.4], 28, 24, 7),
  key(T.end, [-6, -4, 0], 120, 36, 8, 32, true),
  key(T.end + 1.5, [8, 20, 0], 530, 30, 9),
  key(END, [8, 20, 0], 505, 22, 8),
]);

const pt = (p: V3) => (t: number) => tilt(p, thAt(t));
const A = (p: (t: number) => V3, dx = 0, dy = 0) => anchor(camAt, p, dx, dy);
const CHIPS: ChipSpec[] = [
  { text: "Schaltung\nrattert?", from: 0.03, to: T.teil - 0.1, y: 0.18, variant: "title" },
  { text: "Schaltauge", from: W("das"), to: T.daran - 0.08, px: A(() => [0, 1.5, HZ], 0, -190) },
  { text: "Schaltwerk", from: W("komplettes"), to: T.weich - 0.1, px: A(() => [2, -9, 2], 250, -60) },
  { text: "weiches Aluminium", from: W("absichtlich"), to: T.kippt - 0.08, y: 0.15 },
  { text: "Sollbiegestelle", from: W("weich.") + 0.1, to: T.kippt - 0.08, px: A(() => [0, -1.35, HZ], 60, 330) },
  { text: "Schaltauge verbogen", from: T.rahmen + 0.1, to: T.schief - 0.08, px: A(pt([BOLT[0], BOLT[1], HZ]), 60, 250) },
  { text: "Rahmen heil ✓", from: W("Rahmen"), to: T.schief - 0.08, y: 0.15 },
  { text: "Ansicht von hinten", from: T.schief + 0.1, to: T.zwoelf - 0.08, y: 0.15 },
  { text: "schief", from: W("schief.") - 0.1, to: T.zwoelf - 0.08, px: A(pt([0, -14, 0]), -250, -60) },
  { text: "< 4 mm", from: W("keine"), to: T.schon - 0.08, y: 0.17, variant: "title" },
  { text: "Kette rattert", from: W("Kette"), to: W("springt.") - 0.05, y: 0.15 },
  { text: "Kette springt!", from: W("springt."), to: T.test - 0.08, y: 0.15 },
  { text: "Schnell-Test", from: T.test, to: T.beide - 0.1, y: 0.16, variant: "title" },
  { text: "senkrecht ✓", from: W("senkrecht") - 0.1, to: T.zug - 0.08, y: 0.15 },
  { text: "Ritzel", from: W("unter"), to: T.zug - 0.08, px: A(() => [0, 3, 0], -290, -40) },
  { text: "Röllchen", from: W("Schaltröllchen"), to: T.zug - 0.08, px: A(() => [0, -11, 0], -290, 0) },
  { text: "Zug drehen hilft nicht ✗", from: W("hilft"), to: T.lehre - 0.08, y: 0.15 },
  { text: "Richtlehre", from: W("mit"), to: T.tausch - 0.08, y: 0.15 },
  { text: "gerade ✓", from: W("gerichtet,") + 0.4, to: T.tausch - 0.05, px: A(() => [0, -3, 5], 0, 230) },
  { text: "neues Schaltauge:\nwenige Euro", from: W("wenige") - 0.1, to: T.end - 0.08, y: 0.17 },
  { text: "Folge für mehr\nBike-Technik", from: T.end, to: END, y: 0.17, variant: "title" },
];

/** vertical reference + actual pulley line, drawn towards the rear camera */
const PlumbLines: React.FC<{ t: number }> = ({ t }) => {
  const o = win(t, T.schief + 0.2, T.zwoelf, 0.3) + win(t, T.beide + 0.2, T.lehre, 0.35);
  if (o < 0.02) return null;
  const th = thAt(t);
  const x = -9;
  const z = cogZ(6);
  const top: V3 = [x, 5, z];
  const len = 24 * Math.min(1, o);
  const off = Math.abs(th) > 1.5 * D;
  const g = tilt([x, G[1] + 3, z], th);
  const b = tilt([x, TN[1] - 3.4, z], th);
  return (
    <group>
      <Rod a={top} b={[x, 5 - len, z]} r={0.16} kind="white" look={LOOK} emissive={0.9} />
      <Rod a={g} b={b} r={0.24} kind={off ? "red" : "green"} look={LOOK} emissive={0.8} />
      {[G[1], TN[1]].map((y) => (
        <Dot key={y} at={tilt([x, y, z], th)} r={0.62} kind={off ? "red" : "green"} look={LOOK} emissive={0.9} />
      ))}
      <Dot at={[x, 0, z]} r={0.62} kind="white" look={LOOK} emissive={0.9} />
      {off &&
        Array.from({ length: 6 }, (_, i) => {
          const p = (a: number): V3 => tilt([x, TN[1] - 2.6, z], a);
          return <Rod key={i} a={p((th * i) / 6)} b={p((th * (i + 1)) / 6)} r={0.13} kind="red" look={LOOK} emissive={0.8} />;
        })}
    </group>
  );
};

/** cog spacing bracket */
const Spacing: React.FC<{ t: number; cogRot: number }> = ({ t, cogRot }) => {
  const o = win(t, W("Ritzel") - 0.1, T.schon + 0.1, 0.3);
  if (o < 0.02) return null;
  const x = -(cogR(10) + 2.3);
  const y = 0.6;
  const z1 = cogZ(9);
  const z2 = cogZ(10);
  return (
    <group>
      {[
        [z1, cogR(9)],
        [z2, cogR(10)],
      ].map(([z, r]) => (
        <Rod key={z} a={[-r - 0.3, y, z]} b={[-r - 0.3 + (x + r + 0.3) * o, y, z]} r={0.07} kind="accent" look={LOOK} emissive={1} />
      ))}
      {[9, 10].map((i) => (
        <Sprocket key={i} teeth={COGS[i]} thickness={0.18} look={LOOK} kind="accent" boreR={cogR(i) - 1.2} rotation={cogRot - 6 * 0.37 + i * 0.37} position={[0, 0, cogZ(i)]} emissive={0.2} />
      ))}
      <Rod a={[x + 0.15, y, z1]} b={[x + 0.15, y, z2]} r={0.15} kind="accent" look={LOOK} emissive={1} />
      {[z1, z2].map((z) => (
        <Dot key={z} at={[x + 0.15, y, z]} r={0.15} kind="accent" look={LOOK} emissive={1} />
      ))}
    </group>
  );
};

// ------------------------------------------------------------------ scenes
const FullBike: React.FC<{ t: number; lean: number; offset: number }> = ({ t, lean, offset }) => {
  const s = solveDrive({ cog: 6, th: thAt(t), offset });
  return (
    <group position={[0, BIKE.ground, 0]} rotation={[lean, 0, 0]}>
      <group position={[0, -BIKE.ground, 0]}>
        <Bike look={LOOK} H={70} sx={0} alpha={lean > 0 ? 0.15 : -s.ring} hlx={{ seatpost: 0, saddle: 0, bar: 0, crank: 0 }} hideDrive />
        <group position={[BIKE.rear[0], BIKE.rear[1], 4.85]}>
          <Drive look={LOOK} s={s} offset={offset} wheel={false} />
          <Hanger look={LOOK} th={0} />
          <Derailleur look={LOOK} s={s} th={0} />
        </group>
      </group>
    </group>
  );
};

const Scene: React.FC<{ t: number }> = ({ t }) => {
  if (t >= T.kippt && t < T.rahmen) {
    const l = falls(t);
    return (
      <group>
        <Shadow at={[8, BIKE.ground + 0.2, 2 + 40 * Math.sin(l)]} sx={230} sz={50 + 90 * Math.sin(l)} />
        <FullBike t={t} lean={l} offset={0} />
      </group>
    );
  }
  if (t >= T.end) {
    return (
      <group>
        <FloorShadow />
        <FullBike t={t} lean={0} offset={offAt(t) * 1.6} />
      </group>
    );
  }
  const th = thAt(t);
  const still = t >= T.zwoelf && t < T.schon ? offAt(T.zwoelf) + (t - T.zwoelf) * 5 : t >= T.lehre || (t >= T.teil && t < T.daran) ? 0 : offAt(t);
  const s = solveDrive({ cog: cogAt(t), th, offset: still, jitter: rattle(t) });
  // hanger beauty shots: derailleur slides away along the bolt
  const apart = (step(t, W("ein") - 0.1, W("Teil:")) - step(t, T.daran - 0.05, T.daran + 0.55)) * 1;
  const soloHanger = t >= T.weich && t < T.kippt;
  const noMech = soloHanger || (t >= T.rahmen && t < T.schief) || t >= T.lehre;
  const hide = apart > 0.98 || noMech;
  const glowH = win(t, W("ein"), T.daran + 0.2) * 0.45;
  const wheel = t < T.weich || (t >= T.schief && t < T.tausch);
  const swap = t >= T.tausch;
  const outT = step(t, T.tausch + 0.05, T.tausch + 0.6);
  const inT = step(t, T.tausch + 0.35, W("wenige") + 0.25);
  const kind = t < T.weich ? "accent" : soloHanger ? "accent" : noMech && t < T.lehre ? (th > 2 * D ? "red" : "alu") : "alu";
  const sweep = -Math.PI / 2 + Math.PI * 1.5 * ease((t - T.lehre - 0.2) / 2.0);
  return (
    <group>
      <RearFrame look={LOOK} glow={win(t, W("Rahmen") - 0.1, T.schief + 0.2) * 0.5} />
      {!soloHanger && t < T.tausch && (t < T.rahmen || t >= T.schief) && <Drive look={LOOK} s={s} offset={still} wheel={wheel} chain={!hide && apart < 0.02} />}
      {swap ? (
        <>
          {outT < 0.99 && (
            <group position={[0, -9 * outT * outT, 7 * outT]} rotation={[0.9 * outT, 0, 0.6 * outT]}>
              <Hanger look={LOOK} th={BENT} kind="red" glow={0.1} />
            </group>
          )}
          {inT > 0.01 && (
            <group position={[0, 0, 12 * (1 - inT)]}>
              <Hanger look={LOOK} th={0} kind="green" glow={0.2} />
            </group>
          )}
        </>
      ) : (
        <Hanger look={LOOK} th={th} glow={q(glowH, 10)} kind={kind} />
      )}
      {!hide && (
        <Derailleur
          look={LOOK}
          s={s}
          th={th + rattle(t) * 0.12}
          out={apart * 26}
          barrel={(t < T.teil ? t * 5 : 0) + (t > T.zug && t < T.lehre ? Math.sin((t - T.zug) * 5) * 3 : 0)}
          glow={win(t, W("komplettes") - 0.1, T.weich, 0.2) * 0.8}
        />
      )}
      {!hide && apart < 0.02 && <Cable look={LOOK} />}
      {t >= T.lehre && t < T.tausch && <Gauge look={LOOK} th={th} ang={sweep} o={step(t, T.lehre, T.lehre + 0.35)} />}
      <PlumbLines t={t} />
      <Spacing t={t} cogRot={s.cog} />
    </group>
  );
};

export const Schaltauge: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  return (
    <AbsoluteFill>
      <ThreeCanvas width={VW} height={VH} gl={{ antialias: false }}>
        <Cam state={camAt(t)} />
        <StudioLights look={LOOK} />
        <Scene t={t} />
        <PostPass look={LOOK} backdrop={METAL_BG} />
      </ThreeCanvas>
      <Chips chips={CHIPS} />
      <Captions words={words} y={0.68} />
      <Voice slug="schaltauge" dur={SCHALTAUGE_DURATION} />
      <Sfx at={0} name="rattle" vol={0.35} />
      <Sfx at={W("ein") - 0.1} name="whoosh" vol={0.3} />
      <Sfx at={HIT - 0.03} name="crash" vol={0.6} />
      <Sfx at={W("Kette") - 0.1} name="rattle" vol={0.3} />
      <Sfx at={W("springt.")} name="tick" vol={0.7} />
      <Sfx at={W("senkrecht")} name="ding" vol={0.25} />
      <Sfx at={W("gerichtet,") + 0.35} name="ding" vol={0.25} />
      <Sfx at={W("wenige") - 0.15} name="whoosh" vol={0.3} />
    </AbsoluteFill>
  );
};
