// "Sind 32 Zoll das neue 29?" – angle of attack, inertia and fit (metal look).
import { ThreeCanvas } from "@remotion/three";
import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import wordsJson from "../../data/zoll32.words.json";
import { Cam, V3, clamp01, ease } from "../../three/camera";
import { Arc3, Arrow3, Dot, FPS, METAL_BG, Rod, Sfx, Shadow, VH, VW, Voice, anchor, camTrack, key, ordered, q, step, win } from "../../three/kit";
import { PostPass, StudioLights } from "../../three/Studio";
import { Captions, ChipSpec, Chips, Word, wordAt } from "../../ui/Overlay";
import { Mtb, MtbWheel, Person, R20, R29, R32, ROOT, Trail, attack, contactX, mtbGeo, rollY } from "./rig";

const words = wordsJson as Word[];
const W = (w: string, n = 0) => wordAt(words, w, n);
const END = 44.7;
export const ZOLL32_DURATION = Math.round(END * FPS);
const LOOK = "metal" as const;
const D = Math.PI / 180;

const T = ordered({
  alle: W("Alle"),
  winkel: W("Das", 1),
  klein: W("Trifft"),
  hit: W("prallt"),
  over: W("Das", 2),
  gross: W("Ein", 1),
  hit2: W("trifft", 1) + 0.55,
  roll2: W("rollt"),
  test: W("In"),
  haken: W("Aber"),
  masse: W("Die"),
  labor: W("Im", 1),
  spuer: W("Das", 4),
  kurve: W("engen") - 0.25,
  tall: W("Große", 1),
  small: W("Bei", 1),
  fit: W("Lass"),
  end: W("Folge"),
});

// ------------------------------------------------------------------ motion
const CX20 = contactX(R20);
const CX32 = contactX(R32);
const deg = (r: number) => Math.round(attack(r) / D);
const smooth = (a: number, b: number, t: number) => a + (b - a) * clamp01(t);

/** small wheel: rolls in, slams into the root, rebounds, then gets hauled over with a hop */
const small = (t: number) => {
  let x: number;
  let hop = 0;
  if (t < T.hit) x = CX20 - 46 * (1 - clamp01((t - T.klein) / (T.hit - T.klein)) ** 2);
  else if (t < T.over) x = CX20 - 7 * Math.exp(-(t - T.hit) * 3.2) * Math.abs(Math.sin((t - T.hit) * 6.5));
  else {
    const u = t - T.over;
    x = CX20 + 14 * u + 13 * u * u;
    const jump = T.over + 0.95;
    if (t > jump) hop = Math.max(0, 62 * (t - jump) - 98 * (t - jump) ** 2);
  }
  return { x, y: Math.max(rollY(x, R20), rollY(x, R20) + hop), shake: t > T.hit ? Math.exp(-(t - T.hit) * 5) * Math.sin(t * 70) * 0.8 : 0 };
};
const big = (t: number) => {
  let x: number;
  const a = T.hit2;
  if (t < a) x = CX32 - 50 * (1 - clamp01((t - T.gross) / (a - T.gross)) ** 2);
  else if (t < T.roll2) x = smooth(CX32, CX32 + 1.5, (t - a) / (T.roll2 - a));
  else x = CX32 + 1.5 + 78 * ((t - T.roll2) ** 2 / (t - T.roll2 + 0.5));
  return { x, y: rollY(x, R32) };
};

// ------------------------------------------------------------------ camera
const RX = (t: number) => (t - T.test) * 100;
const camAt = camTrack([
  key(0, [10, 20, 0], 470, 52, 11),
  key(1.7, [2, 22, 0], 400, 40, 8),
  key(T.alle - 0.03, [0, 22, 0], 385, 30, 7),
  key(T.alle, [58, 37, 0], 570, 58, 12, 32, true),
  key(T.winkel - 0.03, [58, 37, 0], 540, 34, 8),
  key(T.winkel, [-12, 16, 0], 330, 26, 8, 32, true),
  key(T.klein - 0.03, [-10, 12, 0], 285, 10, 5),
  key(T.klein, [-24, 9, 0], 255, 16, 6, 32, true),
  key(T.hit + 0.1, [-12, 7, 0], 240, 7, 5),
  key(T.over, [-8, 6, 0], 215, 3, 4),
  key(T.gross - 0.03, [34, 14, 0], 290, 12, 7),
  key(T.gross, [-26, 14, 0], 330, 16, 7, 32, true),
  key(T.hit2 + 0.1, [-10, 13, 0], 300, 6, 5),
  key(T.roll2, [-8, 12, 0], 285, 3, 4),
  key(T.test - 0.03, [28, 16, 0], 330, 14, 7),
  key(T.test, [RX(T.test) + 6, 18, 0], 400, 64, 19, 32, true),
  key(T.haken - 0.03, [RX(T.haken) - 12, 18, 0], 370, 40, 17),
  key(T.haken, [0, 32, 0], 265, -34, 6, 32, true),
  key(T.masse + 0.2, [0, 30, 0], 245, -8, 3),
  key(T.labor - 0.03, [0, 30, 0], 238, 10, 3),
  key(T.labor, [0, 42, 0], 545, 24, 4, 32, true),
  key(T.spuer - 0.03, [0, 42, 0], 525, 10, 3),
  key(T.spuer, [58, 37, 0], 560, 34, 8, 32, true),
  key(T.kurve - 0.03, [62, 37, 0], 525, 22, 7),
  key(T.kurve, [58, 34, 0], 520, 74, 14, 32, true),
  key(T.tall - 0.03, [58, 34, 0], 480, 60, 13),
  key(T.tall, [46, 44, 0], 790, 34, 6, 32, true),
  key(T.small - 0.03, [46, 44, 0], 750, 18, 5),
  key(T.small, [50, 42, 0], 660, 30, 6, 32, true),
  key(W("schnell"), [50, 36, 0], 550, 8, 4),
  key(T.fit - 0.03, [50, 36, 0], 530, 4, 4),
  key(T.fit, [42, 46, 0], 720, -14, 5, 32, true),
  key(T.end - 0.03, [42, 46, 0], 690, 8, 4),
  key(T.end, [58, 34, 0], 590, 40, 9, 32, true),
  key(END, [58, 34, 0], 550, 20, 7),
]);

const A = (p: (t: number) => V3, dx = 0, dy = 0) => anchor(camAt, p, dx, dy);
const G_SMALL = mtbGeo(R32, 0);
const CHIPS: ChipSpec[] = [
  { text: "32 Zoll –\ndas neue 29?", from: 0.03, to: T.alle - 0.1, y: 0.17, variant: "title" },
  { text: "Trend: 32-Zoll-Laufräder", from: T.alle, to: T.winkel - 0.08, y: 0.15 },
  { text: "Der Aufprallwinkel", from: W("Geheimnis"), to: T.klein - 0.08, y: 0.16, variant: "title" },
  { text: "kleines Rad: 20 Zoll", from: T.klein, to: T.gross - 0.08, y: 0.15 },
  { text: `${deg(R20)}° steil`, from: T.hit + 0.35, to: T.over + 0.1, px: A(() => [4, 30, 19], 170, -90) },
  { text: "bremst ✗", from: W("bremst"), to: T.gross - 0.08, px: A((t) => [small(t).x, small(t).y + R20, 0], 0, -110) },
  { text: "großes Rad: 32 Zoll", from: T.gross, to: T.roll2 - 0.05, y: 0.15 },
  { text: `${deg(R32)}° flacher`, from: T.hit2 + 0.1, to: T.roll2 + 0.15, px: A(() => [4, 30, 19], 190, -90) },
  { text: "Gegen 29 Zoll sind es\nnur gut 1° Vorteil", from: T.roll2 + 0.2, to: T.test - 0.08, y: 0.16 },
  { text: "≈ 4 % schneller", from: W("vier") - 0.1, to: T.haken - 0.08, y: 0.17, variant: "title" },
  { text: "erster Test", from: T.test + 0.1, to: W("vier") - 0.18, y: 0.15 },
  { text: "Der Haken", from: T.haken, to: T.masse - 0.05, y: 0.16, variant: "title" },
  { text: "Masse weiter außen", from: W("Masse"), to: T.labor - 0.08, y: 0.15 },
  { text: "gleicher Schub", from: T.labor + 0.05, to: W("siebenundzwanzig") - 0.16, y: 0.112 },
  { text: "+27 % Trägheit", from: W("siebenundzwanzig") - 0.1, to: T.spuer - 0.08, y: 0.112 },
  { text: "29 Zoll", from: T.labor + 0.1, to: T.spuer - 0.08, x: 0.8, y: 0.27 },
  { text: "32 Zoll", from: T.labor + 0.2, to: T.spuer - 0.08, x: 0.2, y: 0.52 },
  { text: "Antritt: mehr Kraft", from: T.spuer + 0.1, to: T.kurve - 0.08, y: 0.15 },
  { text: "Kurve: träger", from: T.kurve + 0.05, to: T.tall - 0.08, y: 0.15 },
  { text: "1,95 m ✓", from: T.tall + 0.15, to: T.small - 0.08, x: 0.77, y: 0.27 },
  { text: "kleiner Rahmen", from: T.small, to: T.fit - 0.08, y: 0.13 },
  { text: "zu eng ✗", from: W("schnell") - 0.1, to: T.fit - 0.08, y: 0.225 },
  { text: "Körpermaße messen", from: T.fit + 0.05, to: T.end - 0.08, y: 0.12 },
  { text: "Folge für mehr\nBike-Technik", from: T.end, to: END, y: 0.17, variant: "title" },
];

// ------------------------------------------------------------------ scenes
/** ramp the wheel has to climb: tangent at the contact point */
const Ramp: React.FC<{ R: number; o: number; kind: "red" | "green"; ghost?: number }> = ({ R, o, kind, ghost }) => {
  if (o < 0.02) return null;
  const a = attack(R);
  const cx = contactX(R);
  // contact point on the root surface
  const px = -ROOT * Math.sin(a);
  const py = ROOT * Math.cos(a);
  const z = 19;
  const gx = px - py / Math.tan(a);
  const L = 58 * o;
  return (
    <group>
      <Rod a={[gx - 34, 0.4, z]} b={[gx + 46 * o, 0.4, z]} r={0.55} kind="white" look={LOOK} emissive={0.9} />
      <Rod a={[gx, 0, z]} b={[gx + Math.cos(a) * L, Math.sin(a) * L, z]} r={0.85} kind={kind} look={LOOK} emissive={0.8} />
      <Arc3 c={[gx, 0, z]} R={30} a0={0} a1={Math.max(0.05, a * o)} r={0.6} kind={kind} look={LOOK} />
      {ghost !== undefined && <Rod a={[gx, 0, z - 1]} b={[gx + Math.cos(ghost) * L, Math.sin(ghost) * L, z - 1]} r={0.35} kind="red" look={LOOK} emissive={0.6} />}
      <Dot at={[px, py, z]} r={1.5} kind={kind} look={LOOK} emissive={1} />
      <Rod a={[cx, R, z]} b={[px, py, z]} r={0.35} kind="white" look={LOOK} emissive={0.6} />
    </group>
  );
};

const Hook: React.FC<{ t: number }> = ({ t }) => {
  // the 29er rolls in and "grows" to 32
  const g = step(t, W("zweiunddreißig") - 0.1, W("Zoll") + 0.1);
  const x = 60 * (1 - ease(t / 1.6)) - 6 * t;
  const pulse = 0.12 * Math.sin(t * 9) * win(t, 1.6, T.alle, 0.4);
  return (
    <group>
      <Trail look={LOOK} x0={-150} x1={150} z={92} roots={[]} />
      <group position={[x - 14, R29, 24]}>
        <MtbWheel look={LOOK} R={R29} rotation={-x / R29} />
      </group>
      <group position={[x + 14, R32 * (0.8 + 0.2 * g), -24]} scale={0.8 + 0.2 * g + pulse * 0.12}>
        <MtbWheel look={LOOK} R={R32} rotation={-x / R32} rim="accent" rimGlow={q(0.15 + pulse, 10)} />
      </group>
    </group>
  );
};

const Race: React.FC<{ t: number }> = ({ t }) => {
  const s = (t - T.test) * 100;
  const roots = [100, 200, 300];
  const lane = (R: number, z: number, d: number, accent: boolean) => {
    const near = roots.reduce((a, r) => (Math.abs(r - d) < Math.abs(a - d) ? r : a), 9999);
    return (
      <group position={[d, rollY(d - near, R), z]}>
        <MtbWheel look={LOOK} R={R} rotation={-d / R} rim={accent ? "accent" : "alu"} rimGlow={accent ? 0.2 : 0} />
      </group>
    );
  };
  return (
    <group>
      <Trail look={LOOK} x0={-140} x1={560} z={96} roots={roots} />
      {lane(R29, 24, s, false)}
      {lane(R32, -22, s * 1.04, true)}
    </group>
  );
};

const Mass: React.FC<{ t: number }> = ({ t }) => {
  const o = step(t, W("Masse") - 0.15, W("sitzt"));
  const o2 = step(t, W("weiter") - 0.1, W("außen."));
  const pulse = q(0.15 + 0.35 * o * (0.6 + 0.4 * Math.sin(t * 9)), 10);
  const r = R32 - 6;
  return (
    <group position={[0, R32, 0]}>
      <MtbWheel look={LOOK} R={R32} rotation={-t * 0.9} rim="accent" rimGlow={pulse} />
      {/* rim circle of the 29er for comparison */}
      {o > 0.02 && <Arc3 c={[0, 0, 7]} R={R29 - 6} a0={Math.PI / 2} a1={Math.PI / 2 + Math.PI * 2 * o} r={0.3} kind="white" look={LOOK} />}
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const a = (i / 6) * Math.PI * 2 + 0.5;
        return o2 > 0.05 ? (
          <Arrow3 key={i} a={[Math.cos(a) * 8, Math.sin(a) * 8, 7]} b={[Math.cos(a) * (8 + (r - 8) * o2), Math.sin(a) * (8 + (r - 8) * o2), 7]} r={0.65} kind="red" look={LOOK} emissive={0.7} />
        ) : null;
      })}
    </group>
  );
};

/** same push on both wheels: angular speed ~ 1 / inertia */
const SpinUp: React.FC<{ t: number }> = ({ t }) => {
  const u = Math.max(0, t - T.labor - 0.25);
  const ang = 0.4 * u * u;
  const Y29 = 118;
  const Y32 = 36;
  const arc = (R: number, x: number, y: number, a: number, kind: "green" | "red") => (
    <Arc3 c={[x, y, 6]} R={R + 3.2} a0={Math.PI / 2} a1={Math.PI / 2 - Math.max(0.05, Math.min(a, Math.PI * 1.94))} r={1.0} kind={kind} look={LOOK} />
  );
  return (
    <group>
      <group position={[-20, Y29, 0]}>
        <MtbWheel look={LOOK} R={R29} rotation={-ang} />
      </group>
      <group position={[20, Y32, 0]}>
        <MtbWheel look={LOOK} R={R32} rotation={-ang / 1.27} rim="accent" rimGlow={0.2} />
      </group>
      {arc(R29, -20, Y29, ang, "green")}
      {arc(R32, 20, Y32, ang / 1.27, "red")}
    </group>
  );
};

const Ride: React.FC<{ t: number }> = ({ t }) => {
  const curve = t >= T.kurve;
  const u = t - T.spuer;
  const d = curve ? 300 + (t - T.kurve) * 115 : 18 * u + 26 * u * u;
  const lean = curve ? 24 * D * step(t, T.kurve, T.kurve + 0.6) : 0;
  const slab = -((d % 80) + 80) % 80;
  return (
    <group>
      <group position={[slab, 0, 0]}>
        {[-3, -2, -1, 0, 1, 2, 3, 4].map((k) => (
          <group key={k} position={[k * 80 + 40, 0, 0]}>
            <Trail look={LOOK} x0={-40} x1={40} z={90} roots={[]} />
          </group>
        ))}
      </group>
      <group rotation={[-lean, 0, 0]}>
        <group position={[0, 0, 0]} rotation={[0, 0, curve ? 0 : 3.5 * D * win(t, T.spuer, T.kurve, 0.4)]}>
          <Mtb look={LOOK} R={R32} size={1} dist={d} steer={curve ? -0.16 * step(t, T.kurve, T.kurve + 0.6) : 0} />
        </group>
      </group>
      {!curve && u > 0.4 && <Arrow3 a={[150, 62, 0]} b={[150 + 34 * step(t, T.spuer + 0.4, T.spuer + 1), 62, 0]} r={1.6} kind="red" look={LOOK} emissive={0.6} />}
    </group>
  );
};

const Fit: React.FC<{ t: number }> = ({ t }) => {
  if (t < T.small) {
    return (
      <group>
        <Trail look={LOOK} x0={-60} x1={190} z={110} roots={[]} />
        <Mtb look={LOOK} R={R32} size={1} dist={0} crank={0.3} />
        <Person look={LOOK} H={195} at={[36, 0, -36]} />
      </group>
    );
  }
  if (t < T.fit) {
    const o = step(t, W("schnell") - 0.2, W("schnell") + 0.15);
    const g = G_SMALL;
    const pul = 1 + 0.12 * Math.sin(t * 12);
    // toe of the forward foot vs. front tyre / tyre vs. saddle
    const toe: V3 = [g.bb[0] + 17 + 13, g.bb[1] + 4, 13];
    const tyre: V3 = [g.front[0] - Math.sqrt(R32 ** 2 - (toe[1] - R32) ** 2), toe[1], 4];
    const top: V3 = [g.rear[0] - 6, R32 * 2 - 0.5, 0];
    const sad: V3 = [g.saddle[0] - 9, g.saddle[1] - 3, 0];
    return (
      <group>
        <Trail look={LOOK} x0={-60} x1={170} z={110} roots={[]} />
        <Mtb look={LOOK} R={R32} size={0} dist={0} crank={-Math.PI / 2 + 1.2} />
        {t < W("schnell") && <Person look={LOOK} H={155} at={[34, 0, -38 - 60 * step(t, W("schnell") - 0.5, W("schnell"))]} jersey="green" />}
        {o > 0.02 && (
          <group>
            <Rod a={toe} b={tyre} r={1.3 * o} kind="red" look={LOOK} emissive={0.8} />
            <Dot at={toe} r={2.4 * o * pul} kind="red" look={LOOK} emissive={0.8} />
            <Dot at={tyre} r={2.4 * o * pul} kind="red" look={LOOK} emissive={0.8} />
            <Rod a={top} b={sad} r={1.3 * o} kind="red" look={LOOK} emissive={0.8} />
            <Dot at={top} r={2.4 * o * pul} kind="red" look={LOOK} emissive={0.8} />
            <Dot at={sad} r={2.4 * o * pul} kind="red" look={LOOK} emissive={0.8} />
          </group>
        )}
      </group>
    );
  }
  const o = step(t, T.fit + 0.05, T.fit + 0.7);
  const o2 = step(t, T.fit + 0.6, T.fit + 1.2);
  const o3 = step(t, T.fit + 1.1, T.fit + 1.7);
  const M: React.FC<{ a: V3; b: V3; k: number }> = ({ a, b, k }) =>
    k < 0.02 ? null : (
      <group>
        <Rod a={a} b={[a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]} r={0.9} kind="accent" look={LOOK} emissive={0.8} />
        <Dot at={a} r={2.2} kind="accent" look={LOOK} emissive={0.8} />
        <Dot at={[a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]} r={2.2} kind="accent" look={LOOK} emissive={0.8} />
      </group>
    );
  return (
    <group>
      <Trail look={LOOK} x0={-70} x1={150} z={110} roots={[]} />
      <Person look={LOOK} H={175} at={[42, 0, 0]} armFwd={0.85} />
      <M a={[2, 0, 0]} b={[2, 175, 0]} k={o} />
      <M a={[44, 0, 26]} b={[44, 82, 26]} k={o2} />
      <M a={[42, 139, 30]} b={[78, 104, 30]} k={o3} />
    </group>
  );
};

const Scene: React.FC<{ t: number }> = ({ t }) => {
  if (t < T.alle) return <Hook t={t} />;
  if (t < T.winkel || t >= T.end) {
    const d = (t < T.winkel ? t - T.alle : t - T.end) * 110;
    const slab = -(d % 80);
    return (
      <group>
        <group position={[slab, 0, 0]}>
          {[-2, -1, 0, 1, 2, 3, 4].map((k) => (
            <group key={k} position={[k * 80 + 40, 0, 0]}>
              <Trail look={LOOK} x0={-40} x1={40} z={90} roots={[]} />
            </group>
          ))}
        </group>
        <Shadow at={[58, 0.3, 0]} sx={210} sz={46} />
        <Mtb look={LOOK} R={R32} size={1} dist={d} />
      </group>
    );
  }
  if (t < T.klein) {
    // principle first: where does the wheel touch, how steep is that spot?
    const cx = contactX(R29);
    const x = cx - 26 * (1 - ease((t - T.winkel) / 0.75));
    return (
      <group>
        <Trail look={LOOK} x0={-150} x1={150} />
        <group position={[x, R29, 0]}>
          <MtbWheel look={LOOK} R={R29} rotation={-x / R29} />
        </group>
        <Ramp R={R29} o={step(t, T.winkel + 0.75, W("Winkel.") - 0.1)} kind="green" />
      </group>
    );
  }
  if (t < T.gross) {
    const s = small(t);
    return (
      <group>
        <Trail look={LOOK} x0={-150} x1={150} />
        <group position={[s.x + s.shake, s.y, 0]}>
          <MtbWheel look={LOOK} R={R20} rotation={-s.x / R20} />
        </group>
        <Ramp R={R20} o={step(t, T.hit + 0.25, T.hit + 0.7) * (1 - step(t, T.over + 0.05, T.over + 0.35))} kind="red" />
      </group>
    );
  }
  if (t < T.test) {
    const s = big(t);
    return (
      <group>
        <Trail look={LOOK} x0={-150} x1={150} />
        <group position={[s.x, s.y, 0]}>
          <MtbWheel look={LOOK} R={R32} rotation={-s.x / R32} rim="accent" rimGlow={0.2} />
        </group>
        <Ramp R={R32} o={step(t, T.hit2 + 0.02, T.hit2 + 0.4) * (1 - step(t, T.roll2 + 0.05, T.roll2 + 0.35))} kind="green" ghost={attack(R20)} />
      </group>
    );
  }
  if (t < T.haken) return <Race t={t} />;
  if (t < T.labor) return <Mass t={t} />;
  if (t < T.spuer) return <SpinUp t={t} />;
  if (t < T.tall) return <Ride t={t} />;
  return <Fit t={t} />;
};

export const Zoll32: React.FC = () => {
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
      <Voice slug="zoll32" dur={ZOLL32_DURATION} />
      <Sfx at={0} name="whoosh" vol={0.4} />
      <Sfx at={T.hit} name="thud" vol={0.7} />
      <Sfx at={T.over + 1.7} name="thud" vol={0.4} />
      <Sfx at={T.hit2} name="boing" vol={0.25} />
      <Sfx at={T.roll2 + 0.1} name="whoosh" vol={0.25} />
      <Sfx at={T.haken} name="tick" vol={0.5} />
      <Sfx at={T.kurve - 0.1} name="whoosh" vol={0.3} />
      <Sfx at={W("schnell")} name="tick" vol={0.6} />
      <Sfx at={T.fit + 0.6} name="ding" vol={0.2} />
    </AbsoluteFill>
  );
};
