import { Composition } from "remotion";
import { Test } from "./test/Test";
import { Freilauf, FREILAUF_DURATION } from "./videos/freilauf/Freilauf";
import { Wachs, WACHS_DURATION } from "./videos/wachs/Wachs";
import { Sattel, SATTEL_DURATION } from "./videos/sattel/Sattel";
import { Schaltauge, SCHALTAUGE_DURATION } from "./videos/schaltauge/Schaltauge";
import { Zoll32, ZOLL32_DURATION } from "./videos/zoll32/Zoll32";
import { Auflage, AUFLAGE_DURATION } from "./videos/auflageflaeche/Auflage";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition id="Freilauf" component={Freilauf} durationInFrames={FREILAUF_DURATION} fps={30} width={1080} height={1920} />
      <Composition id="Wachs" component={Wachs} durationInFrames={WACHS_DURATION} fps={30} width={1080} height={1920} />
      <Composition id="Sattel" component={Sattel} durationInFrames={SATTEL_DURATION} fps={30} width={1080} height={1920} />
      <Composition id="Schaltauge" component={Schaltauge} durationInFrames={SCHALTAUGE_DURATION} fps={30} width={1080} height={1920} />
      <Composition id="Zoll32" component={Zoll32} durationInFrames={ZOLL32_DURATION} fps={30} width={1080} height={1920} />
      <Composition id="Auflage" component={Auflage} durationInFrames={AUFLAGE_DURATION} fps={30} width={1080} height={1920} />
      <Composition id="TestToon" component={Test} durationInFrames={60} fps={30} width={1080} height={1920} defaultProps={{ look: "toon" as const }} />
      <Composition id="TestMetal" component={Test} durationInFrames={60} fps={30} width={1080} height={1920} defaultProps={{ look: "metal" as const }} />
    </>
  );
};
