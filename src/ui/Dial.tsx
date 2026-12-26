// Pressure gauge overlay (SVG): navy card style, needle + value.
import React from "react";
import { NAVY, NAVY_BORDER } from "./Overlay";

export const Dial: React.FC<{ value: number; max?: number; o: number; good?: [number, number]; label?: string; x?: number; y?: number; size?: number }> = ({ value, max = 6, o, good, label = "bar", x = 540, y = 400, size = 380 }) => {
  if (o < 0.01) return null;
  const A0 = 215; // degrees, left end
  const SW = 250;
  const ang = (v: number) => ((A0 - (SW * Math.max(0, Math.min(max, v))) / max) * Math.PI) / 180;
  const pt = (v: number, r: number) => [200 + Math.cos(ang(v)) * r, 200 - Math.sin(ang(v)) * r];
  const arc = (a: number, b: number, r: number) => {
    const [x0, y0] = pt(a, r);
    const [x1, y1] = pt(b, r);
    return `M${x0},${y0} A${r},${r} 0 ${((b - a) / max) * SW > 180 ? 1 : 0} 1 ${x1},${y1}`;
  };
  const bad = good && (value < good[0] - 0.05 || value > good[1] + 0.05);
  const col = good ? (bad ? "#ff7a66" : "#6fdca4") : "#bfe4f3";
  const [nx, ny] = pt(value, 112);
  return (
    <svg viewBox="0 0 400 400" width={size} height={size} style={{ position: "absolute", left: x - size / 2, top: y - size / 2, opacity: o, scale: String(0.9 + 0.1 * o), filter: "drop-shadow(0 10px 24px rgba(8,16,36,0.35))" }}>
      <circle cx={200} cy={200} r={188} fill={NAVY} stroke={NAVY_BORDER} strokeWidth={8} />
      <path d={arc(0, max, 150)} stroke="#3a4c7c" strokeWidth={20} fill="none" strokeLinecap="round" />
      {good && <path d={arc(good[0], good[1], 150)} stroke="#4fc08a" strokeWidth={20} fill="none" />}
      {Array.from({ length: max + 1 }, (_, i) => {
        const [a, b] = pt(i, 128);
        return (
          <text key={i} x={a} y={b + 9} fill="#dfe8f5" fontSize={26} fontWeight={700} fontFamily="Arimo, Arial" textAnchor="middle">
            {i}
          </text>
        );
      })}
      <line x1={200} y1={200} x2={nx} y2={ny} stroke={col} strokeWidth={10} strokeLinecap="round" />
      <circle cx={200} cy={200} r={16} fill={col} />
      <text x={200} y={298} fill={col} fontSize={74} fontWeight={700} fontFamily="Arimo, Arial" textAnchor="middle">
        {value.toFixed(1).replace(".", ",")}
      </text>
      <text x={200} y={338} fill="#dfe8f5" fontSize={34} fontWeight={700} fontFamily="Arimo, Arial" textAnchor="middle">
        {label}
      </text>
    </svg>
  );
};
