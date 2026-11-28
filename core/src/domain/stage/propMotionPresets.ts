import type { PropMotion } from '../script/StageElements.ts';

/**
 * How fast a prop motion repeats (`hertz`; for `spin`, turns per second) and how far it goes (`amplitude`: degrees
 * for `sway` and `flutter`, a share of the view-box height for `bob`). `0` where it does not apply: `open` and
 * `light` follow the scene's state, not the clock.
 */
export type MotionPreset = Readonly<{ hertz: number; amplitude: number }>;

export const PROP_MOTION_PRESETS: Readonly<Record<PropMotion, MotionPreset>> = {
  sway: { hertz: 0.4, amplitude: 4 },
  flutter: { hertz: 0.8, amplitude: 10 },
  spin: { hertz: 0.25, amplitude: 0 },
  bob: { hertz: 0.3, amplitude: 0.03 },
  open: { hertz: 0, amplitude: 0 },
  light: { hertz: 0, amplitude: 0 },
};
