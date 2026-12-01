import type { FC } from 'react';
import { Composition } from 'remotion';
import { CrowdSheet, crowdSheetMetadata } from './CrowdSheet.tsx';

// The background crowds behind the cast (`--props='{"sheet":"presets","aspect":"9:16"}'`, or `{"sheet":"festival"}`
// for the festival crowd sad and cheering in both aspects, or `{"sheet":"period","look":"friars"}` for a period look).
export const CrowdSheetComposition: FC = () => (
  <Composition
    id="CrowdSheet"
    component={CrowdSheet}
    width={1920}
    height={1080}
    fps={30}
    durationInFrames={120}
    defaultProps={{ sheet: 'festival' as const }}
    calculateMetadata={crowdSheetMetadata}
  />
);
