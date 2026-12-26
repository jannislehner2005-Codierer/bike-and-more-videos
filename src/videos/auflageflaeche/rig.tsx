// Tyre-pressure video: deformable tyre, contact patch under glass, tyre cross-section (toon look). Units cm, ground y = 0.
import React, { useLayoutEffect, useMemo } from "react";
import * as THREE from "three";
import { V3 } from "../../three/camera";
import { Rod } from "../../three/kit";
import { Wheel } from "../../three/parts";
import { Look, mat } from "../../three/Studio";

export const R = 34; // outer tyre radius
export const TR = 2.1; // tyre section radius

// ------------------------------------------------------------------ road profile
export const COB = 13; // cobble length
export const COB_H = 2.0;
export const cobble = (x: number) => {
  const u = ((x % COB) + COB) % COB; // 0..COB
  const v = (u / COB) * 2 - 1;
  return COB_H * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(v), 4)), 0.5);
};
/** centre height of a rigid wheel resting on the cobbles */
export const rigidY = (x: number) => {
  let y = 0;
  for (let i = -30; i <= 30; i++) {
    const d = i * 0.7;
    y = Math.max(y, cobble(x + d) + Math.sqrt(R * R - d * d));
  }
  return y;
};

/** Tyre whose rubber is pressed flat where it would sink into the ground h(x); vertices are updated in place. */
export const SoftTire: React.FC<{ look: Look; x: number; y: number; h?: (x: number) => number }> = ({ look, x, y, h }) => {
  const { geo, base } = useMemo(() => {
    const g = new THREE.TorusGeometry(R - TR, TR, 32, 300);
    return { geo: g, base: (g.attributes.position.array as Float32Array).slice() };
  }, []);
  useLayoutEffect(() => {
    const p = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const bx = base[i * 3];
      let by = base[i * 3 + 1];
      let bz = base[i * 3 + 2];
      if (by < -R * 0.6) {
        const g = (h ? h(x + bx) : 0) - y; // ground in wheel coordinates
        // sink depth of the tread directly below this vertex
        const tread = -Math.sqrt(Math.max(0, R * R - bx * bx));
        const sink = Math.max(0, g - tread);
        if (sink > 0) {
          const rad = Math.hypot(bx, by);
          const depth = Math.max(0, Math.min(1, (rad - (R - 2 * TR)) / (2 * TR)));
          by = Math.max(by + sink * depth * 0.75, g + 0.01);
          bz *= 1 + 0.28 * sink * Math.sin(Math.PI * Math.min(1, depth * 0.85 + 0.1));
        }
      }
      p.setXYZ(i, bx, by, bz);
    }
    p.needsUpdate = true;
    geo.computeVertexNormals();
  });
  return <mesh geometry={geo} material={mat("rubber", look)} position={[x, y, 0]} frustumCulled={false} />;
};

/** full wheel: rotating rim + spokes, static (symmetric) deformable tyre */
export const RoadWheel: React.FC<{ look: Look; x: number; y: number; dist: number; h?: (x: number) => number; fork?: boolean }> = ({ look, x, y, dist, h, fork }) => (
  <group>
    <SoftTire look={look} x={x} y={y} h={h} />
    <group position={[x, y, 0]}>
      <Wheel look={look} rotation={-dist / R} rimR={R - 2 * TR + 0.4} tire={false} />
      {fork &&
        [1, -1].map((s) => (
          <group key={s}>
            <Rod a={[0, 0, s * 5.4]} b={[-14, 38, s * 4.2]} r={1.3} kind="frame" look={look} />
          </group>
        ))}
      {fork && <Rod a={[-13.6, 37.4, -4.6]} b={[-13.6, 37.4, 4.6]} r={2} kind="frame" look={look} />}
      {fork && <Rod a={[-13.6, 37.4, 0]} b={[-21, 58, 0]} r={2.3} kind="frame" look={look} />}
    </group>
  </group>
);

export const Cobbles: React.FC<{ look: Look; from: number; to: number; w?: number }> = ({ look, from, to, w = 3 }) => {
  const geo = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-COB / 2 + 0.25, -5);
    for (let i = 0; i <= 28; i++) {
      const v = -1 + (2 * i) / 28;
      s.lineTo((v * (COB - 0.5)) / 2, COB_H * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(v), 4)), 0.5));
    }
    s.lineTo(COB / 2 - 0.25, -5);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 9, bevelEnabled: true, bevelSize: 0.35, bevelThickness: 0.5, bevelSegments: 3 });
    g.translate(0, -0.35, -4.5);
    return g;
  }, []);
  const n: [number, number][] = [];
  for (let i = Math.floor(from / COB); i <= Math.ceil(to / COB); i++) for (let k = -w; k <= w; k++) n.push([i, k]);
  return (
    <group>
      {n.map(([i, k]) => (
        <mesh key={`${i}|${k}`} geometry={geo} position={[(i + 0.5) * COB, k ? -0.15 * Math.abs((i * 7 + k * 3) % 3) : 0, k * 10.4]} material={mat((i * 5 + k * 3) % 4 === 0 ? "darkSteel" : "alu", look)} />
      ))}
    </group>
  );
};

/** glass plate with the glowing contact patch, meant to be filmed from below */
export const patchSize = (sink: number): [number, number] => [Math.sqrt(2 * R * sink) * 0.92, Math.sqrt(2 * TR * sink) * 1.05];
export const Patch: React.FC<{ look: Look; sink: number; glow?: number; ring?: number }> = ({ look, sink, glow = 0.5, ring }) => {
  const [a, b] = patchSize(sink);
  const Ell: React.FC<{ a: number; b: number; y: number }> = ({ a: ea, b: eb, y }) => (
    <group>
      {Array.from({ length: 40 }, (_, i) => {
        const p = (k: number): V3 => [Math.cos((k / 40) * Math.PI * 2) * ea, y, Math.sin((k / 40) * Math.PI * 2) * eb];
        return i % 2 ? null : <Rod key={i} a={p(i)} b={p(i + 1)} r={0.08} kind="red" look={look} emissive={0.6} />;
      })}
    </group>
  );
  return (
    <group>
      <mesh position={[0, -0.06, 0]} scale={[a, 0.08, b]} material={mat("accent", look, { emissive: glow })}>
        <cylinderGeometry args={[1, 1, 1, 64]} />
      </mesh>
      {/* tread sipes */}
      {[-0.6, -0.3, 0, 0.3, 0.6].map((k) => (
        <mesh key={k} position={[k * a, -0.11, 0]} scale={[0.1, 0.05, b * Math.sqrt(1 - k * k) * 1.5]} rotation={[0, 0.35, 0]} material={mat("frame", look)}>
          <boxGeometry args={[1, 1, 1]} />
        </mesh>
      ))}
      {ring !== undefined && <Ell a={patchSize(ring)[0]} b={patchSize(ring)[1]} y={-0.2} />}
    </group>
  );
};

// ------------------------------------------------------------------ cross-section
const SEG = 72;
const BEAD: [number, number] = [1.05, 0];

/** casing band as a closed strip, squashed towards the rim. s = 1 full height, small = bottomed out. */
const Band: React.FC<{ look: Look; s: number; r: number; off: number; th: number; kind: "rubber" | "accent" | "red"; depth: number; load: number }> = ({ look, s, r, off, th, kind, depth, load }) => {
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array((SEG + 1) * 8 * 3), 3));
    const idx: number[] = [];
    const quad = (a: number, b: number, flip: boolean) => {
      for (let i = 0; i < SEG; i++) {
        const p = i * 8 + a;
        const q1 = i * 8 + b;
        const p2 = p + 8;
        const q2 = q1 + 8;
        if (flip) idx.push(p, q1, p2, q1, q2, p2);
        else idx.push(p, p2, q1, q1, p2, q2);
      }
    };
    quad(0, 1, false); // front cap (outer/inner)
    quad(2, 3, true); // back cap
    quad(4, 5, true); // outer wall (front/back)
    quad(6, 7, false); // inner wall
    g.setIndex(idx);
    return g;
  }, []);
  useLayoutEffect(() => {
    const p = geo.attributes.position as THREE.BufferAttribute;
    const cy = -Math.sqrt(Math.max(0.01, r * r - BEAD[0] * BEAD[0]));
    const a0 = Math.atan2(-cy, BEAD[0]);
    const bottom = cy - r; // unloaded tread
    const floor = bottom * s; // squashed tread
    const flat = (1 - s) * 0.9 + load * 0.12;
    const pt = (i: number, rr: number): [number, number] => {
      const a = a0 - ((Math.PI + 2 * a0) * i) / SEG;
      let z = Math.cos(a) * rr;
      let y = cy + Math.sin(a) * rr;
      const depthK = Math.min(1, Math.max(0, y / bottom));
      z *= 1 + (1 - s) * 0.62 * Math.sin(Math.PI * Math.min(1, depthK * 0.95 + 0.05));
      y = y * s;
      // flat contact zone
      const lim = (floor + (bottom - (cy - rr)) * -1) * 1 + flat * 0.35;
      if (y < lim) y = lim + (y - lim) * 0.12;
      return [z, y];
    };
    for (let i = 0; i <= SEG; i++) {
      const o = pt(i, r - off);
      const n = pt(i, r - off - th);
      const d = depth / 2;
      const k = i * 8;
      p.setXYZ(k, d, o[1], o[0]);
      p.setXYZ(k + 1, d, n[1], n[0]);
      p.setXYZ(k + 2, -d, o[1], o[0]);
      p.setXYZ(k + 3, -d, n[1], n[0]);
      p.setXYZ(k + 4, d, o[1], o[0]);
      p.setXYZ(k + 5, -d, o[1], o[0]);
      p.setXYZ(k + 6, d, n[1], n[0]);
      p.setXYZ(k + 7, -d, n[1], n[0]);
    }
    p.needsUpdate = true;
    geo.computeVertexNormals();
  });
  const m = useMemo(() => {
    const c = mat(kind, look, { emissive: kind === "rubber" ? 0 : 0.25 }).clone();
    c.side = THREE.DoubleSide;
    return c;
  }, [kind, look]);
  return <mesh geometry={geo} material={m} frustumCulled={false} />;
};

export const SECTION_R = 2.3;
/** tread height below the bead line for a given squash */
export const sectionFloor = (s: number) => (-Math.sqrt(SECTION_R ** 2 - BEAD[0] ** 2) - SECTION_R) * s + ((1 - s) * 0.9 + 0.12) * 0.35;

export const Section: React.FC<{ look: Look; s: number; tube?: "accent" | "red" }> = ({ look, s, tube = "accent" }) => {
  const rim = useMemo(() => {
    const o: [number, number][] = [
      [-1.5, -0.55], [-1.12, -0.55], [-1.12, 0.35], [-0.5, 0.75], [0.5, 0.75], [1.12, 0.35], [1.12, -0.55], [1.5, -0.55], [1.55, 0.6], [1.0, 2.3], [0.35, 2.9], [-0.35, 2.9], [-1.0, 2.3], [-1.55, 0.6],
    ];
    const sh = new THREE.Shape(o.map(([x, y]) => new THREE.Vector2(x, y)));
    const h = new THREE.Path([[-0.95, 1.05], [0.95, 1.05], [0.62, 2.05], [-0.62, 2.05]].map(([x, y]) => new THREE.Vector2(x, y)));
    sh.holes.push(h);
    const g = new THREE.ExtrudeGeometry(sh, { depth: 3, bevelEnabled: false });
    g.translate(0, 0, -1.5);
    g.rotateY(Math.PI / 2);
    return g;
  }, []);
  return (
    <group>
      <mesh geometry={rim} material={mat("alu", look)} />
      <Band look={look} s={s} r={SECTION_R} off={0} th={0.34} kind="rubber" depth={3} load={1} />
      <Band look={look} s={s} r={SECTION_R} off={0.36} th={0.13} kind={tube} depth={2.9} load={1} />
    </group>
  );
};

// ------------------------------------------------------------------ sidewall print
export const SidewallText: React.FC<{ x: number; y: number; text: string; mid: number; span: number }> = ({ x, y, text, mid, span }) => {
  const { geo, m } = useMemo(() => {
    const n = 60;
    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i <= n; i++) {
      const a = mid - span / 2 + (span * i) / n;
      for (const [k, r] of [
        [0, R - 1.45],
        [1, R - 2.95],
      ]) {
        pos.push(Math.cos(a) * r, Math.sin(a) * r, TR + 0.04);
        uv.push(i / n, k ? 0 : 1);
      }
      if (i < n) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    const c = document.createElement("canvas");
    c.width = 2048;
    c.height = 160;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 128px Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 1024, 84, 2000);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return { geo: g, m: new THREE.MeshBasicMaterial({ map: t, transparent: true, side: THREE.DoubleSide }) };
  }, [text, mid, span]);
  return <mesh geometry={geo} material={m} position={[x, y, 0]} />;
};

/** floor pump with gauge */
export const Pump: React.FC<{ look: Look; at: V3; stroke: number }> = ({ look, at, stroke }) => (
  <group position={at}>
    <mesh position={[0, 1, 0]} material={mat("black", look)}>
      <boxGeometry args={[22, 2, 9]} />
    </mesh>
    <Rod a={[0, 1, 0]} b={[0, 46, 0]} r={2.3} kind="accent" look={look} />
    <Rod a={[0, 46, 0]} b={[0, 49, 0]} r={2.8} kind="black" look={look} />
    <Rod a={[0, 40, 0]} b={[0, 52 + 22 * stroke, 0]} r={0.8} kind="steel" look={look} />
    <Rod a={[0, 53 + 22 * stroke, -13]} b={[0, 53 + 22 * stroke, 13]} r={1.9} kind="black" look={look} />
    <mesh position={[0, 10, 4]} rotation={[Math.PI / 2, 0, 0]} material={mat("white", look)}>
      <cylinderGeometry args={[5, 5, 2.4, 40]} />
    </mesh>
    <Rod a={[0, 10, 5.4]} b={[2.4, 12.8, 5.4]} r={0.35} kind="red" look={look} />
  </group>
);

export const Snow: React.FC<{ look: Look; t: number; box?: number }> = ({ look, t, box = 170 }) => {
  const seeds = useMemo(() => {
    let s = 77;
    const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    return Array.from({ length: 150 }, () => [r(), r(), r(), 0.5 + r() * 0.8]);
  }, []);
  return (
    <group>
      {seeds.map(([a, b, c, k], i) => {
        const y = box - (((b * box + t * 38 * k) % box) + box) % box;
        return (
          <mesh key={i} position={[(a - 0.5) * box * 1.3 + Math.sin(t * 1.5 + i) * 3, y, (c - 0.5) * box]} scale={0.55 + k * 0.55} material={mat("white", look, { emissive: 0.5 })}>
            <sphereGeometry args={[1, 10, 8]} />
          </mesh>
        );
      })}
    </group>
  );
};
