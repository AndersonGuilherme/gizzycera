import type { MotionMode } from '../camera/MotionMode.ts';
import type { InsertMotion, InsertPaper } from '../script/Insert.ts';
import { PROP_MOTION_PRESETS } from '../stage/propMotionPresets.ts';

/**
 * How a paper looks: its `base` colour, the `edge` it darkens to toward the frame sides, its `mark` colour (grain,
 * fibres, rules, chalk dust), its `pattern` and the `sheet` a document's page is on. All mid-tone, the edge too (it is
 * a lens's whole surround), so a cut to an insert never jumps in brightness (W5), and the sheets light enough for the inks to read.
 */
export type PaperLook = Readonly<{ base: string; edge: string; mark: string; pattern: 'smudges' | 'grain' | 'fibres' | 'rules' | 'field'; sheet: string }>;

export const PAPER_LOOKS: Readonly<Record<InsertPaper, PaperLook>> = {
  board: { base: '#5f7a6b', edge: '#55705f', mark: '#889d8f', pattern: 'smudges', sheet: '#c4cabd' },
  table: { base: '#8c6c4f', edge: '#7d6047', mark: '#755840', pattern: 'grain', sheet: '#d1bf98' },
  parchment: { base: '#c2ab82', edge: '#a38b62', mark: '#ad9670', pattern: 'fibres', sheet: '#d4c19a' },
  paper: { base: '#bdb7a9', edge: '#a29c8f', mark: '#aaa496', pattern: 'fibres', sheet: '#cfcabd' },
  form: { base: '#b4bcbc', edge: '#9aa3a4', mark: '#8d9aa6', pattern: 'rules', sheet: '#c7cecd' },
  lens: { base: '#a9b9a2', edge: '#6f7a74', mark: '#93a58c', pattern: 'field', sheet: '#c9d3c2' },
};

// A full-frame drawing moves at half a stage prop's pace (it fills the screen), and half that again in gentle mode.
const INSERT_SHARE = 0.5;
const GENTLE_SHARE = 0.5;
const FULL_TURN = 360;

/** The whole drawing's turn (degrees, around its centre) and lift (a share of its height) at `seconds`; `phase` sets it apart. */
export type InsertPose = Readonly<{ rotate: number; lift: number }>;

const shareOf = (mode: MotionMode): number => INSERT_SHARE * (mode === 'gentle' ? GENTLE_SHARE : 1);
const waveOf = (motion: InsertMotion, seconds: number, phase: number): number => Math.sin(2 * Math.PI * PROP_MOTION_PRESETS[motion].hertz * seconds + phase);

const POSES: Readonly<Record<InsertMotion, (seconds: number, phase: number, share: number) => InsertPose>> = {
  sway: (seconds, phase, share) => ({ rotate: PROP_MOTION_PRESETS.sway.amplitude * share * waveOf('sway', seconds, phase), lift: 0 }),
  flutter: (seconds, phase, share) => ({ rotate: PROP_MOTION_PRESETS.flutter.amplitude * share * waveOf('flutter', seconds, phase), lift: 0 }),
  bob: (seconds, phase, share) => ({ rotate: 0, lift: PROP_MOTION_PRESETS.bob.amplitude * share * waveOf('bob', seconds, phase) }),
  spin: (seconds, _phase, share) => ({ rotate: FULL_TURN * PROP_MOTION_PRESETS.spin.hertz * share * seconds, lift: 0 }),
};

/** An insert drawing's pose: still without a motion; the cycles stay those of the stage props (all under 1 Hz). */
export function insertPose(motion: InsertMotion | undefined, moment: Readonly<{ seconds: number; phase: number; mode: MotionMode }>): InsertPose {
  if (motion === undefined) return { rotate: 0, lift: 0 };
  return POSES[motion](moment.seconds, moment.phase, shareOf(moment.mode));
}
