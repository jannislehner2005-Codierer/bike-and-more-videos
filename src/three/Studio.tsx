// Shared 3D "studio": lighting, look presets and a custom post pass
// (toon/line-art edges from depth + normals, gradient backdrop, vignette).
import { useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import React, { useLayoutEffect, useMemo } from "react";
import * as THREE from "three";

export type Look = "toon" | "metal";

export type Backdrop = {
  top: string;
  bottom: string;
};

const vert = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const frag = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D tColor;
uniform sampler2D tNormal;
uniform sampler2D tDepth;
uniform vec2 texel;
uniform float edgeStrength;
uniform float lineWidth;
uniform vec3 lineColor;
uniform vec3 bgTop;
uniform vec3 bgBottom;
uniform float cameraNear;
uniform float cameraFar;
uniform float toneMap;
uniform float exposure;

vec3 aces(vec3 color) {
  // ACES fitted (same as three.js ACESFilmicToneMapping)
  const mat3 ACESInputMat = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));
  const mat3 ACESOutputMat = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));
  color *= exposure / 0.6;
  color = ACESInputMat * color;
  vec3 a = color * (color + 0.0245786) - 0.000090537;
  vec3 b = color * (0.983729 * color + 0.4329510) + 0.238081;
  color = a / b;
  color = ACESOutputMat * color;
  return clamp(color, 0.0, 1.0);
}
vec3 toSRGB(vec3 c) {
  c = clamp(c, 0.0, 1.0);
  return mix(c * 12.92, pow(c, vec3(0.41666)) * 1.055 - vec3(0.055), step(vec3(0.0031308), c));
}

float linDepth(vec2 uv) {
  float d = texture2D(tDepth, uv).x;
  float z = d * 2.0 - 1.0;
  return (2.0 * cameraNear * cameraFar) / (cameraFar + cameraNear - z * (cameraFar - cameraNear));
}

void main() {
  vec4 col = texture2D(tColor, vUv);
  float rawD = texture2D(tDepth, vUv).x;
  // studio backdrop: soft vertical gradient + subtle radial light
  vec3 bg = mix(bgBottom, bgTop, smoothstep(0.0, 1.0, vUv.y));
  float r = distance(vUv, vec2(0.5, 0.62));
  bg *= 1.0 + 0.10 * (1.0 - smoothstep(0.0, 0.75, r));

  vec3 sc = toneMap > 0.5 ? aces(col.rgb) : col.rgb * exposure;
  vec3 base = mix(bg, sc, col.a);

  float edge = 0.0;
  if (edgeStrength > 0.0) {
    vec2 o = texel * lineWidth;
    float dc = linDepth(vUv);
    vec3 nc = texture2D(tNormal, vUv).xyz * 2.0 - 1.0;
    float de = 0.0;
    float ne = 0.0;
    vec2 offs[8];
    offs[0] = vec2(1.0, 0.0); offs[1] = vec2(-1.0, 0.0);
    offs[2] = vec2(0.0, 1.0); offs[3] = vec2(0.0, -1.0);
    offs[4] = vec2(0.7, 0.7); offs[5] = vec2(-0.7, 0.7);
    offs[6] = vec2(0.7, -0.7); offs[7] = vec2(-0.7, -0.7);
    for (int i = 0; i < 8; i++) {
      vec2 uv2 = vUv + offs[i] * o;
      float d2 = linDepth(uv2);
      de = max(de, abs(d2 - dc) / max(dc, 0.001));
      vec3 n2 = texture2D(tNormal, uv2).xyz * 2.0 - 1.0;
      ne = max(ne, 1.0 - dot(nc, n2));
    }
    float bgHere = step(0.99999, rawD);
    float de2 = smoothstep(0.035, 0.08, de);
    float ne2 = smoothstep(0.28, 0.55, ne) * (1.0 - bgHere);
    edge = clamp(max(de2, ne2), 0.0, 1.0) * edgeStrength;
  }
  vec3 outc = mix(base, lineColor, edge);
  // gentle vignette
  float v = smoothstep(1.05, 0.35, distance(vUv, vec2(0.5)));
  outc *= mix(0.86, 1.0, v);
  gl_FragColor = vec4(toSRGB(outc), 1.0);
}
`;

/**
 * Takes over rendering (useFrame priority 1). Nothing here is time-driven:
 * Remotion's ThreeCanvas calls advance() once per video frame, so the
 * output is fully deterministic.
 */
export const PostPass: React.FC<{
  look: Look;
  backdrop: Backdrop;
  lineWidth?: number;
}> = ({ look, backdrop, lineWidth = 1.6 }) => {
  const { gl, size, viewport } = useThree();
  const dpr = viewport.dpr;
  const w = Math.round(size.width * dpr);
  const h = Math.round(size.height * dpr);

  const targets = useMemo(() => {
    const color = new THREE.WebGLRenderTarget(w, h, {
      samples: 4,
      type: THREE.HalfFloatType,
    });
    const depthTex = new THREE.DepthTexture(w, h);
    depthTex.type = THREE.UnsignedIntType;
    const normal = new THREE.WebGLRenderTarget(w, h, {
      depthTexture: depthTex,
    });
    return { color, normal, depthTex };
  }, [w, h]);

  const normalMat = useMemo(() => new THREE.MeshNormalMaterial(), []);

  const quad = useMemo(() => {
    const mat = new THREE.ShaderMaterial({
      vertexShader: vert,
      fragmentShader: frag,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tColor: { value: null },
        tNormal: { value: null },
        tDepth: { value: null },
        texel: { value: new THREE.Vector2(1 / w, 1 / h) },
        edgeStrength: { value: 1 },
        lineWidth: { value: lineWidth },
        lineColor: { value: new THREE.Color("#1d222b") },
        bgTop: { value: new THREE.Color() },
        bgBottom: { value: new THREE.Color() },
        cameraNear: { value: 0.1 },
        cameraFar: { value: 100 },
        toneMap: { value: 0 },
        exposure: { value: 1 },
      },
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
    mesh.frustumCulled = false;
    const scene = new THREE.Scene();
    scene.add(mesh);
    return { mat, scene, cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1) };
  }, [w, h, lineWidth]);

  useLayoutEffect(() => {
    return () => {
      targets.color.dispose();
      targets.normal.dispose();
      targets.depthTex.dispose();
    };
  }, [targets]);

  useFrame((state) => {
    const { scene, camera } = state;
    const cam = camera as THREE.PerspectiveCamera;
    const prevBg = scene.background;
    scene.background = null;
    gl.setClearColor(0x000000, 0);

    gl.setRenderTarget(targets.color);
    gl.clear();
    gl.render(scene, camera);

    // transparent surfaces (water, glass) must not hide outlines of what is behind them
    const hidden: THREE.Object3D[] = [];
    scene.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | undefined;
      if (o.visible && m && !Array.isArray(m) && m.transparent) {
        o.visible = false;
        hidden.push(o);
      }
    });
    scene.overrideMaterial = normalMat;
    gl.setRenderTarget(targets.normal);
    gl.clear();
    gl.render(scene, camera);
    scene.overrideMaterial = null;
    for (const o of hidden) o.visible = true;
    scene.background = prevBg;

    const u = quad.mat.uniforms;
    u.tColor.value = targets.color.texture;
    u.tNormal.value = targets.normal.texture;
    u.tDepth.value = targets.depthTex;
    u.edgeStrength.value = look === "toon" ? 1 : 0;
    u.toneMap.value = look === "metal" ? 1 : 0;
    u.exposure.value = look === "metal" ? 1.15 : 1.0;
    u.bgTop.value.set(backdrop.top);
    u.bgBottom.value.set(backdrop.bottom);
    u.cameraNear.value = cam.near;
    u.cameraFar.value = cam.far;

    gl.setRenderTarget(null);
    gl.clear();
    gl.render(quad.scene, quad.cam);
  }, 1);

  return null;
};

/** Procedural studio lighting – no HDR downloads, fully deterministic. */
export const StudioLights: React.FC<{ look: Look }> = ({ look }) => {
  return (
    <>
      <ambientLight intensity={look === "toon" ? 1.25 : 0.35} />
      <directionalLight position={[4, 6, 8]} intensity={look === "toon" ? 1.6 : 2.2} />
      <directionalLight position={[-6, 2, 4]} intensity={look === "toon" ? 0.5 : 0.9} color="#cfe2ff" />
      <directionalLight position={[0, -4, -6]} intensity={0.6} color="#ffffff" />
      {look === "metal" ? (
        <Environment resolution={256} frames={1}>
          <color attach="background" args={["#5d6878"]} />
          <Lightformer form="rect" intensity={4} position={[0, 6, 2]} scale={[12, 2, 1]} rotation-x={Math.PI / 2} />
          <Lightformer form="rect" intensity={2.5} position={[-6, 1, 3]} scale={[2, 8, 1]} rotation-y={Math.PI / 2} />
          <Lightformer form="rect" intensity={2.5} position={[6, 1, 3]} scale={[2, 8, 1]} rotation-y={-Math.PI / 2} />
          <Lightformer form="rect" intensity={1.2} color="#9fc3ff" position={[0, -5, 0]} scale={[12, 12, 1]} rotation-x={-Math.PI / 2} />
          <Lightformer form="ring" intensity={3} position={[3, 3, 6]} scale={2} />
        </Environment>
      ) : (
        <Environment resolution={64} frames={1}>
          <Lightformer form="rect" intensity={1.5} position={[0, 5, 5]} scale={[10, 10, 1]} />
        </Environment>
      )}
    </>
  );
};

// ---------- shared materials ----------

const toonRamp = (() => {
  // built lazily in the browser
  let tex: THREE.DataTexture | null = null;
  return () => {
    if (tex) return tex;
    const data = new Uint8Array([90, 90, 90, 255, 170, 170, 170, 255, 235, 235, 235, 255, 255, 255, 255, 255]);
    tex = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
    tex.minFilter = THREE.NearestFilter;
    tex.magFilter = THREE.NearestFilter;
    tex.needsUpdate = true;
    return tex;
  };
})();

export type MatKind =
  | "steel"
  | "darkSteel"
  | "alu"
  | "black"
  | "frame"
  | "accent"
  | "brass"
  | "white"
  | "rubber"
  | "skin"
  | "jersey"
  | "shorts"
  | "wax"
  | "oil"
  | "dirt"
  | "water"
  | "plastic"
  | "red"
  | "green"
  | "wood"
  | "earth"
  | "asphalt";

const COLORS: Record<MatKind, string> = {
  steel: "#d5d9df",
  darkSteel: "#9aa2ad",
  alu: "#b4bcc6",
  black: "#2b2f36",
  frame: "#7e9cd6",
  accent: "#7fe0e8",
  brass: "#e7b77a",
  white: "#f4f5f7",
  rubber: "#3a3d42",
  skin: "#e2b597",
  jersey: "#2f5fa8",
  shorts: "#23262c",
  wax: "#f1ead8",
  oil: "#6b4a2a",
  dirt: "#b58b5a",
  water: "#a9d6ee",
  plastic: "#5d6673",
  red: "#e8523f",
  green: "#4fc08a",
  wood: "#7b5233",
  earth: "#7d8a63",
  asphalt: "#5b626d",
};

const cache = new Map<string, THREE.Material>();

export const mat = (kind: MatKind, look: Look, opts?: { opacity?: number; emissive?: number }) => {
  const key = `${kind}-${look}-${opts?.opacity ?? 1}-${opts?.emissive ?? 0}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const color = new THREE.Color(COLORS[kind]);
  let m: THREE.Material;
  const transparent = (opts?.opacity ?? 1) < 1;
  if (look === "toon") {
    m = new THREE.MeshToonMaterial({
      color,
      gradientMap: toonRamp(),
      transparent,
      opacity: opts?.opacity ?? 1,
      emissive: color.clone().multiplyScalar(opts?.emissive ?? 0),
    });
  } else {
    const metallic = ["steel", "darkSteel", "alu", "brass"].includes(kind);
    m = new THREE.MeshPhysicalMaterial({
      color,
      metalness: metallic ? 0.9 : kind === "frame" ? 0.35 : 0.05,
      roughness:
        kind === "steel" ? 0.22 : kind === "alu" ? 0.3 : kind === "darkSteel" ? 0.35 : kind === "frame" ? 0.25 : kind === "rubber" ? 0.85 : 0.45,
      clearcoat: kind === "frame" ? 1 : 0,
      clearcoatRoughness: 0.15,
      transparent,
      opacity: opts?.opacity ?? 1,
      emissive: color.clone().multiplyScalar(opts?.emissive ?? 0),
    });
  }
  if (transparent) m.depthWrite = false;
  cache.set(key, m);
  return m;
};
