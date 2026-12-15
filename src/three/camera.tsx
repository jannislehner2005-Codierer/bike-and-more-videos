import { useThree } from "@react-three/fiber";
import React, { useLayoutEffect } from "react";
import * as THREE from "three";

export type V3 = [number, number, number];

export type CamState = {
  pos: V3;
  target: V3;
  fov: number;
  roll?: number;
  near?: number;
  far?: number;
};

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const lerp3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const clamp01 = (t: number) => Math.max(0, Math.min(1, t));
/** smooth ease in-out */
export const ease = (t: number) => {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
};
export const easeOut = (t: number) => 1 - Math.pow(1 - clamp01(t), 3);

export const camLerp = (a: CamState, b: CamState, t: number): CamState => ({
  pos: lerp3(a.pos, b.pos, t),
  target: lerp3(a.target, b.target, t),
  fov: lerp(a.fov, b.fov, t),
  roll: lerp(a.roll ?? 0, b.roll ?? 0, t),
  near: a.near ?? b.near,
  far: a.far ?? b.far,
});

/** Orbit helper: camera at distance d around target, azimuth/elevation in degrees. */
export const orbit = (target: V3, d: number, azDeg: number, elDeg: number, fov = 35): CamState => {
  const az = (azDeg * Math.PI) / 180;
  const el = (elDeg * Math.PI) / 180;
  return {
    pos: [target[0] + d * Math.sin(az) * Math.cos(el), target[1] + d * Math.sin(el), target[2] + d * Math.cos(az) * Math.cos(el)],
    target,
    fov,
  };
};

const buildCamera = (c: CamState, aspect: number, cam = new THREE.PerspectiveCamera()) => {
  cam.fov = c.fov;
  cam.aspect = aspect;
  cam.near = c.near ?? 0.5;
  cam.far = c.far ?? 400;
  cam.position.set(...c.pos);
  cam.up.set(0, 1, 0);
  cam.lookAt(new THREE.Vector3(...c.target));
  if (c.roll) cam.rotateZ((c.roll * Math.PI) / 180);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld(true);
  return cam;
};

/** Applies a CamState to the R3F default camera (before the frame is drawn). */
export const Cam: React.FC<{ state: CamState }> = ({ state }) => {
  const { camera, size } = useThree();
  useLayoutEffect(() => {
    buildCamera(state, size.width / size.height, camera as THREE.PerspectiveCamera);
  });
  return null;
};

/** Project a world point to pixel coordinates for DOM overlays (labels). */
export const project = (c: CamState, p: V3, width: number, height: number) => {
  const cam = buildCamera(c, width / height);
  const v = new THREE.Vector3(...p).project(cam);
  return { x: ((v.x + 1) / 2) * width, y: ((1 - v.y) / 2) * height, visible: v.z < 1 };
};
