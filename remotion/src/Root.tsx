import React from "react";
import { Composition } from "remotion";
import { ValenciaShort, VALENCIA_FRAMES } from "./videos/valencia/Bridge";

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="ValenciaShort" component={ValenciaShort} durationInFrames={VALENCIA_FRAMES} fps={30} width={1080} height={1920} />
  </>
);
