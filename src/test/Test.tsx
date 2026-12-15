import { ThreeCanvas } from "@remotion/three";
import React, { useMemo } from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { Cam, orbit } from "../three/camera";
import { PostPass, StudioLights, Look } from "../three/Studio";
import { Chain, Chainring, Cassette, beltPath, pitchRadius } from "../three/parts";

export const Test: React.FC<{ look: Look }> = ({ look }) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const R1 = pitchRadius(50), R2 = pitchRadius(17);
  const path = useMemo(() => beltPath([0, 0], R1, [-40, 2], R2), [R1, R2]);
  const cam = orbit([-4, 3, 0], 38, 25 + frame * 0.2, 12, 35);
  return (
    <AbsoluteFill>
      <ThreeCanvas width={width} height={height}>
        <Cam state={cam} />
        <StudioLights look={look} />
        <Chainring teeth={50} look={look} rotation={-frame * 0.02} />
        <Cassette look={look} position={[-40, 2, 0]} rotation={-frame * 0.02 * 50 / 17} />
        <Chain path={path} offset={frame * 0.02 * R1} look={look} />
        <PostPass look={look} backdrop={look === "toon" ? { top: "#e6e7e9", bottom: "#c9ccd1" } : { top: "#c3c8cf", bottom: "#1a2536" }} />
      </ThreeCanvas>
    </AbsoluteFill>
  );
};
