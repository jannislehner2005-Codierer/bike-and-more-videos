// "Im Winter mit zu viel Druck?" – contact patch, bounce, bottoming out (toon look).
import { ThreeCanvas } from "@remotion/three";
import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import wordsJson from "../../data/auflageflaeche.words.json";
import { Cam, V3 } from "../../three/camera";
import { Arrow3, Dot, FPS, Rod, Sfx, Shadow, TOON_BG, VH, VW, Voice, anchor, camTrack, key, ordered, step, win } from "../../three/kit";
import { PostPass, StudioLights, mat } from "../../three/Studio";
import { Captions, ChipSpec, Chips, Word, wordAt } from "../../ui/Overlay";
import { Dial } from "../../ui/Dial";
import { Bike, Rider } from "../sattel/rig";
import { BIKE, heightForAngle, solveRider } from "../sattel/rigMath";
import { Cobbles, Patch, Pump, R, RoadWheel, Section, SidewallText, Snow, cobble, patchSize, rigidY, sectionFloor } from "./rig";

const words = wordsJson as Word[];
const W = (w: string, n = 0) => wordAt(words, w, n);
const END = 37.1;
export const AUFLAGE_DURATION = Math.round(END * FPS);
const LOOK = "toon" as const;

const T = ordered({
  start: 0,
  hart: W("Ein"),
  huepf: W("Er"),
  lass: W("Lass"),
  schmiegt: W("Der"),
  achtung: W("Aber"),
  dann: W("Dann"),
  regel: W("Faustregel:") - 0.16,
  minimum: W("aber", 1),
  kalt: W("Und", 3),
  service: W("Beim"),
  end: W("Folge"),
});

const HARD = 0.1;
const SOFT = 0.42;
const sinkAt = (t: number) => HARD + (SOFT - HARD) * step(t, W("Luft"), W("wächst."));
const pressAt = (t: number) => {
  if (t < T.achtung) return 4.0 - 0.4 * step(t, W("Luft"), W("ab,") + 0.5);
  if (t < T.regel) return 3.6 - 2.4 * step(t, W("Zu", 1) - 0.1, W("wenig") + 0.5);
  return 4.0 - 0.4 * step(t, W("zehn"), W("weniger") + 0.3);
};
const DROP0 = T.dann + 0.35;
const HITT = W("schlägt") + 0.45;
/** squash of the cross-section: rides at 0.8, slams onto the kerb */
const squash = (t: number) => {
  const a = Math.min(1, Math.max(0, (t - DROP0) / (HITT - DROP0)));
  const back = step(t, HITT + 1.75, HITT + 2.3);
  return 0.86 - 0.62 * a * a * (1 - back * 0.55);
};

// ------------------------------------------------------------------ motion on cobbles
const VX = 62;
const hardPose = (t: number) => {
  const x = VX * t;
  // ballistic hops between stones: the hard tyre leaves the ground again and again
  const P = 0.46;
  const u = (((t + 0.12) % P) + P) % P;
  const hop = Math.max(0, 34 * u - 80 * u * u);
  return { x, y: rigidY(x) + hop, hop };
};
const softPose = (t: number) => {
  const x = 26 * t;
  return { x, y: R + 0.75, hop: 0 };
};

// ------------------------------------------------------------------ camera
const HX = (t: number) => hardPose(t).x;
const SX = (t: number) => softPose(t).x;
const G = BIKE.ground;
const track = camTrack([
  key(0, [-4, 24, 0], 210, 48, 5),
  key(T.hart - 0.03, [-4, 22, 0], 180, 26, 6),
  key(T.hart, [0, 14, 0], 150, 30, 8, 32, true),
  key(W("Straße") - 0.1, [0, 0.5, 0], 58, 22, -24),
  key(T.huepf - 0.03, [0, -1.2, 0], 36, 8, -52),
  key(T.huepf, [0, 16, 0], 150, 24, 5, 32, true),
  key(T.lass - 0.03, [0, 5, 0], 74, 10, 3),
  key(T.lass, [0, -2.6, 0], 44, 14, -46, 32, true),
  key(T.schmiegt - 0.03, [0, -2.2, 0], 38, 4, -55),
  key(T.schmiegt, [0, 1.5, 0], 88, 26, 8, 32, true),
  key(T.achtung - 0.03, [0, -0.5, 0], 62, 8, 5),
  key(T.achtung, [0, 1, 0], 112, 18, 6, 32, true),
  key(T.dann - 0.03, [0, 0, 0], 95, 8, 5),
  key(T.dann, [0, -4.6, 0], 30, 66, 8, 32, true),
  key(HITT, [0, -5.4, 0], 25, 78, 4),
  key(T.regel - 0.03, [0, -5.6, 0], 22.5, 84, 3),
  key(T.regel, [0, 17, 0], 200, 34, 7, 32, true),
  key(T.minimum - 0.03, [0, 17, 0], 178, 14, 5),
  key(T.minimum, [0, 63, 2], 62, 12, 8, 32, true),
  key(T.kalt - 0.03, [0, 63.4, 2], 57, -4, 5),
  key(T.kalt, [38, 8, 0], 620, 30, 10, 32, true),
  key(T.service - 0.03, [42, 8, 0], 570, 18, 8),
  key(T.service, [8, 26, 0], 640, 26, 7, 32, true),
  key(T.end - 0.03, [8, 26, 0], 590, 6, 5),
  key(T.end, [8, 37, 0], 700, 36, 9, 32, true),
  key(END, [8, 37, 0], 670, 16, 7),
]);
const camAt = (t: number) => {
  const c = track(t);
  const dx = t < T.hart || (t >= T.huepf && t < T.lass) ? HX(t) : t >= T.schmiegt && t < T.achtung ? SX(t) : 0;
  return dx ? { ...c, pos: [c.pos[0] + dx, c.pos[1], c.pos[2]] as V3, target: [c.target[0] + dx, c.target[1], c.target[2]] as V3 } : c;
};

const A = (p: (t: number) => V3, dx = 0, dy = 0) => anchor(camAt, p, dx, dy);
const CHIPS: ChipSpec[] = [
  { text: "Zu viel Druck\nim Winter?", from: 0.03, to: T.hart - 0.1, y: 0.17, variant: "title" },
  { text: "Blick von unten", from: W("die") + 0.1, to: T.huepf - 0.08, y: 0.15 },
  { text: "Auflagefläche", from: W("einer"), to: T.huepf - 0.08, px: A(() => [0, 0, 0], 0, 210) },
  { text: "4,0 bar: hüpft", from: T.huepf + 0.05, to: T.lass - 0.08, y: 0.15 },
  { text: "kein Kontakt", from: W("verliert") - 0.1, to: T.lass - 0.08, px: A((t) => [HX(t), 0, 0], 0, 170) },
  { text: "≈ 11 % mehr Fläche\n(Darstellung überhöht)", from: W("wächst.") - 0.3, to: T.schmiegt - 0.05, y: 0.57 },
  { text: "schmiegt sich an", from: W("schmiegt"), to: W("und", 2) - 0.05, y: 0.15 },
  { text: "mehr Halt ✓", from: W("und", 2), to: T.achtung - 0.08, y: 0.15 },
  { text: "Querschnitt", from: T.dann, to: HITT - 0.05, y: 0.15 },
  { text: "Durchschlag!", from: HITT, to: T.regel - 0.08, y: 0.16, variant: "title" },
  { text: "Faustregel", from: T.regel, to: W("zehn") - 0.08, y: 0.42, x: 0.5 },
  { text: "−10 %", from: W("zehn"), to: T.minimum - 0.08, y: 0.4, variant: "title" },
  { text: "Reifenflanke", from: T.minimum + 0.05, to: T.kalt - 0.08, y: 0.15 },
  { text: "draußen messen", from: T.kalt + 0.05, to: T.service - 0.08, y: 0.15 },
  { text: "Druck nach Gewicht", from: T.service + 0.05, to: T.end - 0.08, y: 0.14 },
  { text: "hinten\nmehr", from: W("Gewicht") - 0.2, to: T.end - 0.08, px: A(() => [BIKE.rear[0], G + 10, 0], -40, -330) },
  { text: "vorne\nweniger", from: W("Gewicht") + 0.05, to: T.end - 0.08, px: A(() => [BIKE.front[0], G + 10, 0], 60, -330) },
  { text: "Folge für mehr\nBike-Technik", from: T.end, to: END, y: 0.145, variant: "title" },
];

// ------------------------------------------------------------------ scenes
const Slab: React.FC<{ y?: number; w?: number; l?: number; snow?: boolean }> = ({ y = 0, w = 60, l = 220, snow }) => (
  <group>
    <mesh position={[8, y - 1.5, 0]} material={mat(snow ? "white" : "asphalt", LOOK, { emissive: snow ? 0.1 : 0 })}>
      <boxGeometry args={[l, 3, w]} />
    </mesh>
    <mesh position={[8, y - 5.5, 0]} material={mat("darkSteel", LOOK)}>
      <boxGeometry args={[l, 5, w]} />
    </mesh>
  </group>
);

const Glass: React.FC<{ t: number }> = ({ t }) => {
  const s = t < T.lass ? HARD : sinkAt(t);
  return (
    <group>
      <RoadWheel look={LOOK} x={0} y={R - s} dist={0} fork />
      <mesh position={[0, -0.75, 0]} material={mat("water", LOOK, { opacity: 0.3 })}>
        <boxGeometry args={[70, 1.2, 34]} />
      </mesh>
      {[17.3, -17.3].map((z) => (
        <Rod key={z} a={[-35, -0.75, z]} b={[35, -0.75, z]} r={0.55} kind="frame" look={LOOK} />
      ))}
      {[35, -35].map((x) => (
        <Rod key={x} a={[x, -0.75, -17.3]} b={[x, -0.75, 17.3]} r={0.55} kind="frame" look={LOOK} />
      ))}
      <Patch look={LOOK} sink={s} glow={t >= T.lass ? 0.35 : Math.round((0.3 + 0.2 * Math.sin(t * 8)) * 10) / 10} ring={t >= T.lass ? HARD : undefined} />
    </group>
  );
};

const Kerb: React.FC<{ t: number }> = ({ t }) => {
  const s = squash(t);
  const fall = 3.4 * (1 - step(t, T.dann, DROP0 + 0.05));
  const y = -sectionFloor(s) + fall;
  const hit = t >= HITT - 0.04;
  const pul = 1 + 0.25 * Math.sin((t - HITT) * 14);
  // ground stays fixed: move everything so that the kerb top is at y = -5.2
  const base = -5.6;
  return (
    <group position={[0, base, 0]}>
      <mesh position={[0, -2, 0]} material={mat("darkSteel", LOOK)}>
        <boxGeometry args={[3.4, 4, 16]} />
      </mesh>
      <group position={[0, y, 0]}>
        <Section look={LOOK} s={s} tube={hit ? "red" : "accent"} />
        {hit &&
          [1.31, -1.31].map((z) => (
            <group key={z}>
              <Dot at={[1.75, -0.62, z]} r={0.24 * pul} kind="red" look={LOOK} emissive={0.7} />
            </group>
          ))}
        <Arrow3 a={[0, 6.2, 0]} b={[0, 6.2 - 2.4 * step(t, T.dann + 0.1, HITT), 0]} r={0.28} kind="red" look={LOOK} emissive={0.4} />
      </group>
    </group>
  );
};

const POSE = { H: heightForAngle(147), heel: 0, sx: 0 };
const NOHL = { knee: 0, kneeBack: 0, pelvis: 0, back: 0, cleat: 0 };
const NOBIKE = { seatpost: 0, saddle: 0, bar: 0, crank: 0 };

const Scene: React.FC<{ t: number }> = ({ t }) => {
  if (t < T.hart || (t >= T.huepf && t < T.lass)) {
    const p = hardPose(t);
    return (
      <group>
        <Cobbles look={LOOK} from={p.x - 130} to={p.x + 130} />
        <RoadWheel look={LOOK} x={p.x} y={p.y} dist={p.x} fork />
        <Shadow at={[p.x, 2.3, 0]} sx={30} sz={9} o={1 - Math.min(0.7, p.hop / 5)} />
      </group>
    );
  }
  if (t < T.huepf || (t >= T.lass && t < T.schmiegt)) return <Glass t={t} />;
  if (t < T.achtung) {
    const p = softPose(t);
    const [a] = patchSize(SOFT);
    const o = win(t, W("und", 2) - 0.1, T.achtung, 0.25);
    return (
      <group>
        <Cobbles look={LOOK} from={p.x - 90} to={p.x + 90} />
        <RoadWheel look={LOOK} x={p.x} y={p.y} dist={p.x} h={cobble} fork />
        {o > 0.05 &&
          [-1, 0, 1].map((k) => <Arrow3 key={k} a={[p.x + k * a * 1.3, 9.5, 3.6]} b={[p.x + k * a * 1.3, 9.5 - 6.2 * o, 3.6]} r={0.38} kind="green" look={LOOK} emissive={0.4} />)}
      </group>
    );
  }
  if (t < T.dann) {
    const s = SOFT + 1.35 * step(t, W("Zu", 1) - 0.1, W("wenig") + 0.5);
    return (
      <group>
        <Slab />
        <RoadWheel look={LOOK} x={0} y={R - s} dist={0} fork />
      </group>
    );
  }
  if (t < T.regel) return <Kerb t={t} />;
  if (t < T.kalt) {
    const s = t < T.minimum ? HARD + (SOFT - HARD) * step(t, W("zehn"), W("weniger") + 0.3) : SOFT;
    return (
      <group>
        <Slab />
        <Shadow at={[0, 0.15, 0]} sx={60} sz={16} />
        <RoadWheel look={LOOK} x={0} y={R - s} dist={t < T.minimum ? 0 : (t - T.minimum) * 2} />
        <SidewallText x={0} y={R - s} text="MIN. 3.0 BAR  –  MAX. 6.0 BAR" mid={Math.PI / 2} span={-0.62} />
      </group>
    );
  }
  if (t < T.service) {
    const st = 0.5 + 0.5 * Math.sin((t - T.kalt) * 5);
    return (
      <group>
        <Slab y={G} w={110} l={250} snow />
        <Bike look={LOOK} H={70} sx={0} alpha={1.2} hlx={NOBIKE} />
        <Pump look={LOOK} at={[104, G, 22]} stroke={st} />
        <Rod a={[104, G + 6, 24]} b={[84, G + 2, 24]} r={0.7} kind="black" look={LOOK} />
        <Rod a={[84, G + 2, 24]} b={[58 + 20, 12, 3]} r={0.7} kind="black" look={LOOK} />
        <group position={[8, G, 0]}>
          <Snow look={LOOK} t={t} />
        </group>
      </group>
    );
  }
  const ride = t >= T.end;
  const alpha = ride ? (t - T.end) * 3.1 : 1.4;
  const r = solveRider({ ...POSE, alpha });
  const o = step(t, W("Gewicht") - 0.25, W("Gewicht") + 0.15);
  return (
    <group>
      <Slab y={G} w={80} l={230} />
      <Bike look={LOOK} H={POSE.H} sx={0} alpha={alpha} hlx={NOBIKE} />
      <Rider look={LOOK} r={r} hlx={NOHL} />
      {!ride && o > 0.03 && (
        <group>
          <Arrow3 a={[BIKE.rear[0], 44, 14]} b={[BIKE.rear[0], 44 - 36 * o, 14]} r={2.6} kind="red" look={LOOK} emissive={0.4} />
          <Arrow3 a={[BIKE.front[0], 34, 14]} b={[BIKE.front[0], 34 - 24 * o, 14]} r={1.7} kind="green" look={LOOK} emissive={0.4} />
        </group>
      )}
    </group>
  );
};

export const Auflage: React.FC = () => {
  const t = useCurrentFrame() / FPS;
  const dial = win(t, T.lass, T.schmiegt, 0.2) + win(t, T.achtung, T.dann, 0.2) + win(t, T.regel, T.minimum, 0.2);
  return (
    <AbsoluteFill>
      <ThreeCanvas width={VW} height={VH} gl={{ antialias: false }}>
        <Cam state={camAt(t)} />
        <StudioLights look={LOOK} />
        <Scene t={t} />
        <PostPass look={LOOK} backdrop={TOON_BG} />
      </ThreeCanvas>
      <Dial value={pressAt(t)} o={dial} good={[3.4, 3.75]} y={375} size={360} />
      <Chips chips={CHIPS} />
      <Captions words={words} y={0.68} />
      <Voice slug="auflageflaeche" dur={AUFLAGE_DURATION} />
      {[0.34, 0.8, 1.26, 1.72].map((s) => (
        <Sfx key={s} at={s} name="boing" vol={0.3} />
      ))}
      {[6.78, 7.24, 7.7, 8.16, 8.62].map((s) => (
        <Sfx key={s} at={s} name="boing" vol={0.25} />
      ))}
      <Sfx at={W("Luft") - 0.1} name="hiss" vol={0.4} />
      <Sfx at={W("wenig") - 0.1} name="hiss" vol={0.4} />
      <Sfx at={HITT - 0.03} name="crash" vol={0.5} />
      <Sfx at={W("weniger") + 0.2} name="ding" vol={0.2} />
      <Sfx at={T.service} name="whoosh" vol={0.25} />
    </AbsoluteFill>
  );
};
