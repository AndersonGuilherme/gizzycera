import type { MotionMode } from '../camera/MotionMode.ts';
import { WIND_LIMITS } from '../safety/ElementMotion.ts';
import type { PropMotion } from '../script/StageElements.ts';
import type { MotionSpec, PropFacts } from './ElementFacts.ts';
import type { PartPose, PartPoses } from './PartPose.ts';
import { PROP_MOTION_PRESETS } from './propMotionPresets.ts';

/**
 * One frame of a prop's life: the clock (`seconds`, `phase` offsets one item from the next), the wind's lean now
 * (degrees, already eased and halved in gentle mode, `0` when calm), how open it is (`0..1`), whether its light is on,
 * whether it is travelling along a path, and the project's motion mode.
 */
export type MotionMoment = Readonly<{ seconds: number; phase: number; windAngle: number; open: number; lit: boolean; moving: boolean; mode: MotionMode }>;

/** Why a motion runs this frame: on its own (own motion, travel, open, light), only from the wind, or both. */
type Drive = 'self' | 'wind' | 'both';
type Run = Readonly<{ facts: PropFacts; spec: MotionSpec; moment: MotionMoment; drive: Drive }>;
type Rule = (run: Run) => PartPose;
type Join = (first: number, second: number) => number;

const DEFAULT_OPEN_ANGLE = -100;
const DIM_OPACITY = 0.25;
const FULL_TURN = 360;
const WHOLE_ITEM = '';
/** Motions that follow the scene's state and run whenever the item has them. */
const STATE_MOTIONS: readonly PropMotion[] = ['open', 'light'];

function shareOf(mode: MotionMode): number {
  return mode === 'gentle' ? WIND_LIMITS.gentleShare : 1;
}

function wave(motion: PropMotion, moment: MotionMoment): number {
  const preset = PROP_MOTION_PRESETS[motion];
  const angle = 2 * Math.PI * preset.hertz * moment.seconds + moment.phase;
  return preset.amplitude * shareOf(moment.mode) * Math.sin(angle);
}

/** A wave plus `windShare` of the wind's lean; with the wind in it, capped at 12° (6° gentle), spec §7. */
function windWave(run: Run, motion: PropMotion, windShare: number): PartPose {
  const own = wave(motion, run.moment);
  if (run.drive === 'self') return { rotate: own };
  const cap = WIND_LIMITS.degrees * shareOf(run.moment.mode);
  return { rotate: Math.min(cap, Math.max(-cap, own + windShare * run.moment.windAngle)) };
}

/** A spin the wind alone drives turns faster as the wind leans harder (full speed at 12°). */
function spinPose({ moment, drive }: Run): PartPose {
  const windFactor = drive === 'wind' ? Math.abs(moment.windAngle) / WIND_LIMITS.degrees : 1;
  const degreesPerSecond = FULL_TURN * PROP_MOTION_PRESETS.spin.hertz * shareOf(moment.mode) * windFactor;
  return { rotate: degreesPerSecond * moment.seconds };
}

/** A squeeze alone only squeezes (a door seen from the front); it turns when an angle is given or nothing squeezes. */
function openPose({ spec, moment }: Run): PartPose {
  const turn = (spec.angle ?? DEFAULT_OPEN_ANGLE) * moment.open;
  if (spec.squeeze === undefined) return { rotate: turn };
  const scaleX = 1 - moment.open + spec.squeeze * moment.open;
  if (spec.angle === undefined) return { scaleX };
  return { rotate: turn, scaleX };
}

const RULES: Readonly<Record<PropMotion, Rule>> = {
  sway: (run) => windWave(run, 'sway', 1),
  flutter: (run) => windWave(run, 'flutter', 0.5),
  spin: spinPose,
  bob: ({ facts, moment }) => ({ dy: -wave('bob', moment) * facts.viewBox.height }),
  open: openPose,
  light: ({ moment }) => ({ opacity: moment.lit ? 1 : DIM_OPACITY }),
};

/** Each motion runs at most once a frame; the wind adds its term to that single run. */
function drivesOf(facts: PropFacts, own: PropMotion | undefined, moment: MotionMoment): ReadonlyMap<PropMotion, Drive> {
  const drives = new Map<PropMotion, Drive>();
  const add = (motion: PropMotion | undefined, drive: Drive) => {
    if (motion === undefined) return;
    const before = drives.get(motion);
    drives.set(motion, before !== undefined && before !== drive ? 'both' : drive);
  };
  add(own, 'self');
  if (moment.windAngle !== 0) add(facts.wind, 'wind');
  if (moment.moving) add(facts.travel, 'self');
  STATE_MOTIONS.filter((motion) => Object.hasOwn(facts.motions, motion)).forEach((motion) => add(motion, 'self'));
  return drives;
}

function targetsOf(motion: PropMotion, spec: MotionSpec): readonly string[] {
  if (motion === 'bob' || !spec.parts?.length) return [WHOLE_ITEM];
  return spec.parts;
}

function joined(first: number | undefined, second: number | undefined, join: Join): number | undefined {
  if (first === undefined) return second;
  if (second === undefined) return first;
  return join(first, second);
}

const add: Join = (first, second) => first + second;
const multiply: Join = (first, second) => first * second;

/** Two poses on one part: turns and lifts add, squeezes and fades multiply. */
function combined(first: PartPose, second: PartPose): PartPose {
  const pose = {
    rotate: joined(first.rotate, second.rotate, add),
    dy: joined(first.dy, second.dy, add),
    scaleX: joined(first.scaleX, second.scaleX, multiply),
    opacity: joined(first.opacity, second.opacity, multiply),
  };
  return Object.fromEntries(Object.entries(pose).filter(([, value]) => value !== undefined)) as PartPose;
}

/** The poses of a prop's parts at one moment, from its own motion, the wind, its travel and its open/light state. */
export class PropMotions {
  static posesOf(facts: PropFacts, own: PropMotion | undefined, moment: MotionMoment): PartPoses {
    const poses: Record<string, PartPose> = {};
    for (const [motion, drive] of drivesOf(facts, own, moment)) addPoses(poses, motion, { facts, moment, drive });
    return poses;
  }
}

/** Adds one motion's pose to each part it moves; a motion the item does not describe moves nothing. */
function addPoses(poses: Record<string, PartPose>, motion: PropMotion, run: Omit<Run, 'spec'>): void {
  const spec = Object.hasOwn(run.facts.motions, motion) ? run.facts.motions[motion] : undefined;
  if (spec === undefined) return;
  const pose = RULES[motion]({ ...run, spec });
  targetsOf(motion, spec).forEach((part) => (poses[part] = combined(poses[part] ?? {}, pose)));
}
