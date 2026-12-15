import { Composition } from "remotion";
import { Test } from "./test/Test";
import { Freilauf, FREILAUF_DURATION } from "./videos/freilauf/Freilauf";
import { Wachs, WACHS_DURATION } from "./videos/wachs/Wachs";
import { Sattel, SATTEL_DURATION } from "./videos/sattel/Sattel";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition id="Freilauf" component={Freilauf} durationInFrames={FREILAUF_DURATION} fps={30} width={1080} height={1920} />
      <Composition id="Wachs" component={Wachs} durationInFrames={WACHS_DURATION} fps={30} width={1080} height={1920} />
      <Composition id="Sattel" component={Sattel} durationInFrames={SATTEL_DURATION} fps={30} width={1080} height={1920} />
      <Composition id="TestToon" component={Test} durationInFrames={60} fps={30} width={1080} height={1920} defaultProps={{ look: "toon" as const }} />
      <Composition id="TestMetal" component={Test} durationInFrames={60} fps={30} width={1080} height={1920} defaultProps={{ look: "metal" as const }} />
    </>
  );
};
