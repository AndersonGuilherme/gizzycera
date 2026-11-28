import { cyclePhase, cycleWave, PLAIN_GAIT, shiftedSeconds, type GaitStyle } from './Gait.ts';

/**
 * A flying insect at one moment: how open its wings are (1 spread flat, toward 0 folded up edge-on; the wings are drawn
 * `scaleX = wingOpen` around the body) and the body's lift (negative is up), in drawing units.
 */
export type FlutterPose = Readonly<{ wingOpen: number; bodyY: number }>;
export type FlutterGaitName = 'flutter' | 'idle';

/** How often each gait cycles: the flutter at the 2 Hz ceiling, the rest a slow opening and closing. */
export const FLUTTER_GAITS: Readonly<Record<FlutterGaitName, Readonly<{ hertz: number }>>> = {
  flutter: { hertz: 2 }, idle: { hertz: 0.3 },
};

// `depth` is how far the wings close (from 1 down to 1 - depth), `bob` how far the body rises and sinks. Spec §7: large
// coloured wings must not flicker, so they never close edge-on and follow a smooth cosine; in gentle motion they close
// half as far, and the flutter slows to 1.2 Hz (no flapping crowds).
type Beat = Readonly<{ depth: number; bob: number; hertz: number }>;
const BEATS: Readonly<Record<FlutterGaitName, Readonly<{ standard: Beat; gentle: Beat }>>> = {
  flutter: { standard: { depth: 0.5, bob: 3, hertz: FLUTTER_GAITS.flutter.hertz }, gentle: { depth: 0.25, bob: 1.5, hertz: 1.2 } },
  idle: { standard: { depth: 0.45, bob: 2, hertz: FLUTTER_GAITS.idle.hertz }, gentle: { depth: 0.225, bob: 1, hertz: FLUTTER_GAITS.idle.hertz } },
};

const beatOf = (gait: FlutterGaitName, gentle: boolean): Beat => (gentle ? BEATS[gait].gentle : BEATS[gait].standard);

// Open at the start of each cycle, closing to its deepest half way through; the body bobs a quarter cycle off the wings.
function beat(seconds: number, { depth, bob, hertz }: Beat): FlutterPose {
  const closing = (1 - Math.cos(2 * Math.PI * cyclePhase(seconds, hertz))) / 2;
  return { wingOpen: 1 - depth * closing, bodyY: 0 - bob * cycleWave(seconds, hertz) };
}

/**
 * The flying-insect gaits as pure functions of the time: the same second always gives the same pose. `style` shifts the
 * cycle by the animal's own phase and calms it in gentle motion.
 */
export class FlutterGait {
  static at(gait: FlutterGaitName, seconds: number, style: GaitStyle = PLAIN_GAIT): FlutterPose {
    const chosen = beatOf(gait, style.gentle);
    return beat(shiftedSeconds(seconds, chosen.hertz, style), chosen);
  }
}
