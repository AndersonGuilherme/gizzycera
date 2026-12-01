import type { MotionMode } from '../camera/MotionMode.ts';
import { cycleWave } from '../character/gait/Gait.ts';
import type { CrowdFigure } from './CrowdLayout.ts';
import { CROWD_PRESET_FACTS, type CrowdJson, type CrowdMood, type CrowdMotion } from './CrowdPresets.ts';

/**
 * How an extra stands in a frame: `headTilt` (degrees to its side), `headDown` (−1 looks up … 1 head down), `bodyY`
 * (a jump, in shares of its height), `arms` (0 down … 1 up), `clap` (0 apart … 1 together), `point` (1: one arm points
 * at the sky), `sit` (0 standing … 1 sitting: on its seat, or on the grass for a standing crowd) and `smile` (−1 … 1).
 */
export type CrowdPose = Readonly<{
  headTilt: number; headDown: number; bodyY: number; arms: number; clap: number; point: number; sit: number; smile: number;
}>;

/** The video time in seconds and how much the project lets things move. */
export type CrowdMoment = Readonly<{ seconds: number; mode: MotionMode }>;

type Moving = (figure: CrowdFigure, seconds: number) => Partial<CrowdPose>;
type Behaviour = Readonly<{ rest: (figure: CrowdFigure) => Partial<CrowdPose>; move: Moving }>;

// A wave at `hertz`, shifted by the figure's phase so nobody moves in lockstep.
const wave = (figure: CrowdFigure, seconds: number, hertz: number): number => cycleWave(seconds + figure.phase / hertz, hertz);
const sitting = (figure: CrowdFigure): number => (figure.seated ? 1 : 0);

const CALM: CrowdPose = { headTilt: 0, headDown: 0, bodyY: 0, arms: 0.1, clap: 0, point: 0, sit: 0, smile: 0.4 };

// The presets' idle motions, all slow: a nod now and then, claps and cheers in turns, a sway, the bus rocking together.
const MOTIONS: Readonly<Record<CrowdMotion, Moving>> = {
  bob: (figure, seconds) => ({ headDown: 0.18 * Math.max(0, wave(figure, seconds, 0.25)) }),
  sway: (figure, seconds) => ({ headTilt: 3 * wave(figure, seconds, 0.4) }),
  rock: (figure, seconds) => ({ headTilt: 4 * cycleWave(seconds + figure.phase * 0.1, 0.5) }),
  clap: (figure, seconds) => {
    const turn = (1 + wave(figure, seconds, 0.125)) / 2;
    return { arms: 0.25 + 0.6 * turn, clap: ((1 - turn) * (1 + wave(figure, seconds, 1))) / 2, smile: 0.7 };
  },
};

// Sad: sitting (on the grass, or on its seat), head down, a frown, a slow sigh. Cheering: arms up (a third of them point
// at the sky), looking up, a big smile, jumping once a second (a seated crowd only bounces in its seat).
const MOODS: Readonly<Record<Exclude<CrowdMood, 'calm'>, Behaviour>> = {
  sad: {
    rest: (figure) => ({ headTilt: 4 * figure.side, headDown: 0.8, arms: 0.05, sit: 1, smile: -0.7 }),
    move: (figure, seconds) => ({ headDown: 0.8 + 0.08 * wave(figure, seconds, 0.25) }),
  },
  cheering: {
    rest: (figure) => ({ headDown: -0.5, arms: 0.9, point: figure.variant < 0.35 ? 1 : 0, sit: sitting(figure), smile: 1 }),
    move: (figure, seconds) => ({
      bodyY: (figure.seated ? 0.02 : 0.06) * Math.max(0, wave(figure, seconds, 1)),
      arms: 0.9 + 0.08 * wave(figure, seconds, 1),
      headTilt: 3 * wave(figure, seconds, 0.5),
    }),
  },
};

function behaviourOf(crowd: Pick<CrowdJson, 'preset' | 'mood'>): Behaviour {
  const mood = crowd.mood ?? 'calm';
  if (mood !== 'calm') return MOODS[mood];
  return { rest: (figure) => ({ sit: sitting(figure) }), move: MOTIONS[CROWD_PRESET_FACTS[crowd.preset].motion] };
}

/**
 * The pose of one extra at a moment, from its preset and mood. Every cycle is at or under 1 Hz; in gentle motion the
 * pose is the mood's still rest pose.
 */
export function crowdPoseAt(crowd: Pick<CrowdJson, 'preset' | 'mood'>, figure: CrowdFigure, moment: CrowdMoment): CrowdPose {
  const { rest, move } = behaviourOf(crowd);
  const still = { ...CALM, ...rest(figure) };
  if (moment.mode === 'gentle') return still;
  return { ...still, ...move(figure, moment.seconds) };
}
