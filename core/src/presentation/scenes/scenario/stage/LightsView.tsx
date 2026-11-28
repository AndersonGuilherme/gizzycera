import type { FC } from 'react';
import { AbsoluteFill } from 'remotion';

// A deep blue night, so a dimmed or dark scene looks like evening rather than grey.
const NIGHT = '#000814';

/** The stage lights: the night colour over the world and the background, at the stage's darkness (0: lights on). */
export const LightsView: FC<Readonly<{ darkness: number }>> = ({ darkness }) =>
  darkness <= 0 ? null : <AbsoluteFill style={{ background: NIGHT, opacity: darkness, pointerEvents: 'none' }} />;
