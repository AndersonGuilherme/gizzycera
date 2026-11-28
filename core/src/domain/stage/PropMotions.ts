import type { MotionMode } from '../camera/MotionMode.ts';
import { WIND_LIMITS } from '../safety/ElementMotion.ts';
import type { PropMotion } from '../script/StageElements.ts';
import type { MotionSpec, PropFacts } from './ElementFacts.ts';
import type { PartPose, PartPoses } from './PartPose.ts';
import { leanSum, leanTurns, type Lean } from './propLean.ts';
import { combined } from './partPoseSum.ts';
import { PROP_MOTION_PRESETS } from './propMotionPresets.ts';

/**
 * One frame of a prop's life: the clock (`seconds`, `phase` offsets one item from the next), the wind's lean now
 * (degrees, already eased and halved in gentle mode, `0` when calm), how open it is (`0..1`), how lit it is (`0..1`),
 * whether it is travelling along a path, and the project's motion mode. `windStrength` is the wind's ramped strength
 * now (`WindSway.rampedStrength`, 0..1, free of the motion mode; a wave only the wind drives grows and fades with it), always
 * given: a missing one would let a wind-only wave pop in at full strength. `windSeconds` is the wind blown so far
 * (`WindSway.blownSeconds` summed over the wind's changes) and `travelSeconds` the time since the current move
 * started; spins turn by them so they never jump.
 */
export type MotionMoment = Readonly<{
  seconds: number; phase: number; windAngle: number; open: number; lit: number; moving: boolean; mode: MotionMode;
  windStrength: number; windSeconds?: number; travelSeconds?: number;
}>;

/** Why a motion runs this frame. Each motion runs at most once; the wind adds its term to that single run (F10). */
type Source = 'own' | 'wind' | 'travel' | 'state';
type Run = Readonly<{ facts: PropFacts; spec: MotionSpec; moment: MotionMoment; sources: ReadonlySet<Source> }>;
type Effect = Readonly<{ pose?: PartPose; lean?: Lean }>;
type Rule = (run: Run) => Effect;
type Gathered = Readonly<{ poses: Record<string, PartPose>; leans: Record<string, Lean> }>;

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

/**
 * A sway or flutter: its wave is calm when the item makes it on its own, windy when only the wind drives it; a windy
 * wave is scaled by the wind's ramped strength, so it ramps in and out with the wind (spec §7).
 */
function leanRule(motion: PropMotion, windShare: number): Rule {
  return ({ moment, sources }) => {
    const ownWave = [...sources].some((source) => source !== 'wind') ? wave(motion, moment) : 0;
    const windWave = (wave(motion, moment) - ownWave) * moment.windStrength;
    const windTerm = sources.has('wind') ? windShare * moment.windAngle : 0;
    return { lean: { calm: ownWave, windy: windWave + windTerm } };
  };
}

/**
 * Turns at 90°/s (45° gentle) by the item's clock, the time since its move started, or the wind blown so far. The
 * wind's blown seconds are free of the mode, so gentle halves a wind spin once, like any other spin.
 */
function spinPose({ moment, sources }: Run): Effect {
  const degreesPerSecond = FULL_TURN * PROP_MOTION_PRESETS.spin.hertz * shareOf(moment.mode);
  return { pose: { rotate: degreesPerSecond * spinSecondsOf(moment, sources) } };
}

function spinSecondsOf(moment: MotionMoment, sources: ReadonlySet<Source>): number {
  if (sources.has('own')) return moment.seconds;
  if (sources.has('travel')) return moment.travelSeconds ?? moment.seconds;
  return moment.windSeconds ?? 0;
}

/** A squeeze alone only squeezes (a door seen from the front); it turns when an angle is given or nothing squeezes. */
function openPose({ spec, moment }: Run): Effect {
  const turn = (spec.angle ?? DEFAULT_OPEN_ANGLE) * moment.open;
  if (spec.squeeze === undefined) return { pose: { rotate: turn } };
  const scaleX = 1 - moment.open + spec.squeeze * moment.open;
  if (spec.angle === undefined) return { pose: { scaleX } };
  return { pose: { rotate: turn, scaleX } };
}

const RULES: Readonly<Record<PropMotion, Rule>> = {
  sway: leanRule('sway', 1),
  flutter: leanRule('flutter', 0.5),
  spin: spinPose,
  bob: ({ facts, moment }) => ({ pose: { dy: -wave('bob', moment) * facts.viewBox.height } }),
  open: openPose,
  light: ({ moment }) => ({ pose: { opacity: DIM_OPACITY + (1 - DIM_OPACITY) * moment.lit } }),
};

/** The wind drives its motion while it leans, and a wind spin keeps its angle after the wind has blown. */
function windBlows(facts: PropFacts, moment: MotionMoment): boolean {
  if (moment.windAngle !== 0) return true;
  return facts.wind === 'spin' && (moment.windSeconds ?? 0) > 0;
}

function sourcesOf(facts: PropFacts, own: PropMotion | undefined, moment: MotionMoment): ReadonlyMap<PropMotion, ReadonlySet<Source>> {
  const sources = new Map<PropMotion, Set<Source>>();
  const add = (motion: PropMotion | undefined, source: Source) => {
    if (motion !== undefined) sources.set(motion, (sources.get(motion) ?? new Set<Source>()).add(source));
  };
  add(own, 'own');
  if (windBlows(facts, moment)) add(facts.wind, 'wind');
  if (moment.moving) add(facts.travel, 'travel');
  STATE_MOTIONS.filter((motion) => Object.hasOwn(facts.motions, motion)).forEach((motion) => add(motion, 'state'));
  return sources;
}

function targetsOf(motion: PropMotion, spec: MotionSpec): readonly string[] {
  const parts = spec.parts ?? [];
  if (motion === 'bob' || parts.length === 0) return [WHOLE_ITEM];
  return parts;
}

/** Adds one motion's effect to each part it moves; a motion the item does not describe moves nothing. */
function gather(into: Gathered, motion: PropMotion, run: Omit<Run, 'spec'>): void {
  const spec = Object.hasOwn(run.facts.motions, motion) ? run.facts.motions[motion] : undefined;
  if (spec === undefined) return;
  const { pose, lean } = RULES[motion]({ ...run, spec });
  targetsOf(motion, spec).forEach((part) => {
    if (pose) into.poses[part] = combined(into.poses[part] ?? {}, pose);
    if (lean) into.leans[part] = leanSum(into.leans[part], lean);
  });
}

/** The poses of a prop's parts at one moment, from its own motion, the wind, its travel and its open/light state. */
export class PropMotions {
  static posesOf(facts: PropFacts, own: PropMotion | undefined, moment: MotionMoment): PartPoses {
    const gathered: Gathered = { poses: {}, leans: {} };
    for (const [motion, sources] of sourcesOf(facts, own, moment)) gather(gathered, motion, { facts, moment, sources });
    const cap = WIND_LIMITS.degrees * shareOf(moment.mode);
    const { poses } = gathered;
    Object.entries(leanTurns(gathered.leans, cap)).forEach(([part, rotate]) => (poses[part] = combined(poses[part] ?? {}, { rotate })));
    return poses;
  }
}
