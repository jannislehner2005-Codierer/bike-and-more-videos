// 2D overlay layer: word-synced captions, label chips, title chip, end card.
import { loadFont as loadNunito } from "@remotion/google-fonts/Nunito";
import { loadFont as loadArimo } from "@remotion/google-fonts/Arimo";
import React from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";

const { fontFamily: CAPTION_FONT } = loadNunito("normal", { weights: ["900"], subsets: ["latin", "latin-ext"] });
const { fontFamily: CHIP_FONT } = loadArimo("normal", { weights: ["700"], subsets: ["latin", "latin-ext"] });

export const NAVY = "#14244b";
export const NAVY_BORDER = "#a9c4dc";
export const HIGHLIGHT = "#bfe4f3";

export type Word = { text: string; start: number; end: number };

// ------------------------------------------------------------------ word helpers

const norm = (s: string) => s.toLowerCase().replace(/[^a-zäöüß0-9-]/g, "");

/** Start time (s) of the n-th occurrence of a word in the transcript. */
export const wordAt = (words: Word[], w: string, nth = 0) => {
  let k = 0;
  for (const x of words) {
    if (norm(x.text) === norm(w)) {
      if (k === nth) return x.start;
      k++;
    }
  }
  throw new Error(`word not found: ${w} #${nth}`);
};
export const wordEnd = (words: Word[], w: string, nth = 0) => {
  let k = 0;
  for (const x of words) {
    if (norm(x.text) === norm(w)) {
      if (k === nth) return x.end;
      k++;
    }
  }
  throw new Error(`word not found: ${w} #${nth}`);
};

/** Groups words into short caption lines (max ~3 words / 18 chars, break on punctuation). */
export const groupWords = (words: Word[]) => {
  const groups: Word[][] = [];
  let cur: Word[] = [];
  const len = (g: Word[]) => g.reduce((a, w) => a + w.text.length + 1, 0);
  for (const w of words) {
    const next = [...cur, w];
    if (cur.length && (cur.length >= 3 || len(next) > 19)) {
      groups.push(cur);
      cur = [w];
    } else cur = next;
    if (/[.,?!:;“"]$/.test(w.text)) {
      groups.push(cur);
      cur = [];
    }
  }
  if (cur.length) groups.push(cur);
  return groups;
};

// ------------------------------------------------------------------ captions

export const Captions: React.FC<{ words: Word[]; y?: number; until?: number }> = ({ words, y = 0.66, until }) => {
  const frame = useCurrentFrame();
  const { fps, height } = useVideoConfig();
  const t = frame / fps;
  const groups = React.useMemo(() => groupWords(words), [words]);
  // show group from its first word start until next group start (or its end + 0.4s)
  let active = -1;
  for (let i = 0; i < groups.length; i++) {
    const s = groups[i][0].start;
    const nextS = i + 1 < groups.length ? groups[i + 1][0].start : Infinity;
    const e = Math.min(nextS, groups[i][groups[i].length - 1].end + 0.45);
    if (t >= s - 0.04 && t < e) active = i;
  }
  if (active < 0 || (until !== undefined && t > until)) return null;
  const g = groups[active];
  const gStartF = Math.round(g[0].start * fps);
  const pop = interpolate(frame, [gStartF - 1, gStartF + 4], [0.86, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.back(2)),
  });
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div
        style={{
          position: "absolute",
          left: 60,
          right: 60,
          top: height * y,
          translate: "0 -50%",
          textAlign: "center",
          fontFamily: CAPTION_FONT,
          fontWeight: 900,
          fontSize: 82,
          lineHeight: 1.1,
          letterSpacing: -0.5,
          scale: String(pop),
        }}
      >
        {g.map((w, i) => {
          const isNow = t >= w.start - 0.03 && t < (g[i + 1]?.start ?? w.end + 0.45);
          return (
            <span
              key={i}
              style={{
                color: isNow ? HIGHLIGHT : "#ffffff",
                WebkitTextStroke: `14px ${NAVY}`,
                paintOrder: "stroke fill",
                textShadow: "0 6px 14px rgba(10,20,40,0.45)",
                marginRight: i < g.length - 1 ? 22 : 0,
                display: "inline-block",
              }}
            >
              {w.text.replace(/[„“"]/g, "")}
            </span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

// ------------------------------------------------------------------ chips

export type ChipSpec = {
  text: string;
  from: number; // seconds
  to: number; // seconds
  x?: number; // 0..1 center
  y?: number; // 0..1 center
  /** pixel anchor (from 3D projection) overrides x/y */
  px?: (frame: number) => { x: number; y: number } | null;
  variant?: "label" | "title";
  dim?: boolean; // fades to semi-transparent (as in reference, chips behind action)
};

export const Chip: React.FC<{ spec: ChipSpec }> = ({ spec }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const f0 = spec.from * fps;
  const f1 = spec.to * fps;
  if (frame < f0 - 1 || frame >= f1) return null; // gone before the next cut
  const inT = interpolate(frame, [f0, f0 + 7], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
  const outT = interpolate(frame, [f1 - 5, f1], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const o = Math.min(inT, outT);
  const title = spec.variant === "title";
  let cx = (spec.x ?? 0.5) * width;
  let cy = (spec.y ?? 0.15) * height;
  if (spec.px) {
    const p = spec.px(frame);
    if (p) {
      cx = p.x;
      cy = p.y;
    }
  }
  return (
    <div
      style={{
        position: "absolute",
        left: cx,
        top: cy,
        translate: "-50% -50%",
        scale: String(interpolate(inT, [0, 1], [0.9, 1])),
        opacity: o,
        background: NAVY,
        color: "white",
        fontFamily: CHIP_FONT,
        fontWeight: 700,
        fontSize: title ? 74 : 62,
        lineHeight: title ? 1.32 : 1.15,
        padding: title ? "26px 56px" : "16px 36px",
        borderRadius: title ? 22 : 18,
        border: title ? `4px solid ${NAVY_BORDER}` : "none",
        textAlign: "center",
        whiteSpace: "pre",
        boxShadow: "0 10px 30px rgba(8,16,36,0.28)",
      }}
    >
      {spec.text}
    </div>
  );
};

export const Chips: React.FC<{ chips: ChipSpec[] }> = ({ chips }) => (
  <AbsoluteFill style={{ pointerEvents: "none" }}>
    {chips.map((c, i) => (
      <Chip key={i} spec={c} />
    ))}
  </AbsoluteFill>
);

/** Small dashed arrow, like the reference "- - - >" motion hint. */
export const DashArrow: React.FC<{ x: number; y: number; from: number; to: number; rotate?: number }> = ({ x, y, from, to, rotate = 0 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const o = interpolate(frame, [from * fps, from * fps + 6, to * fps - 6, to * fps], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const shift = ((frame % 20) / 20) * 24;
  return (
    <svg
      width={220}
      height={80}
      style={{ position: "absolute", left: x, top: y, opacity: o, rotate: `${rotate}deg`, translate: "-50% -50%", overflow: "visible" }}
    >
      <g stroke={NAVY} strokeWidth={10} strokeLinecap="round" fill="none">
        <line x1={0} y1={40} x2={150} y2={40} strokeDasharray="22 18" strokeDashoffset={-shift} />
        <polyline points="150,14 186,40 150,66" strokeLinejoin="round" />
      </g>
      <g stroke="white" strokeWidth={4} strokeLinecap="round" fill="none">
        <line x1={0} y1={40} x2={150} y2={40} strokeDasharray="22 18" strokeDashoffset={-shift} />
        <polyline points="150,14 186,40 150,66" strokeLinejoin="round" />
      </g>
    </svg>
  );
};
