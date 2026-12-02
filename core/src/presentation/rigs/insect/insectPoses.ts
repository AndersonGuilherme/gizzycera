import type { Pose } from '../../../domain/cast/PoseAndExpression.ts';
import { FlutterGait, type FlutterGaitName } from '../../../domain/character/gait/FlutterGait.ts';
import type { AnimalMotion } from '../../../domain/script/StageElements.ts';
import type { GaitTime } from '../animals/animalLook.ts';

/**
 * A flying insect at one moment: how open the wings are (`scaleX`, 1 spread flat), how far each wing pair is lifted
 * around its root (degrees; positive raises the tips, negative droops them), the body's lift (negative is up), the whole
 * body's tilt (degrees, positive leans toward the side it faces) and the antennae's turn (positive perks them up,
 * negative splays them down and out).
 */
export type InsectPose = Readonly<{ wingOpen: number; wingLift: number; bodyY: number; tilt: number; antennae: number }>;

type Gesture = Omit<InsectPose, 'wingOpen'>;

const still = (wingLift: number, tilt: number, { antennae = 0, rise = 0 } = {}): Gesture => ({ wingLift, bodyY: rise, tilt, antennae });

/**
 * The cast poses as a butterfly plays them: the wings lift (a wave, a cheer) or droop (a shrug), the body leans in to
 * point or back to think, the antennae perk up or splay, and it rises or sinks a little.
 */
const POSES: Readonly<Record<Pose, Gesture>> = {
  'neutral': still(0, 0),
  'explain': still(10, 6, { antennae: 8 }),
  'point': still(4, 16, { antennae: 12 }),
  'wave': still(22, -6, { antennae: 14, rise: -2 }),
  'raise': still(30, -4, { antennae: 18, rise: -6 }),
  'think': still(6, -10, { antennae: -10 }),
  'shrug': still(-14, 0, { antennae: -18, rise: 3 }),
  'celebrate': still(34, -6, { antennae: 22, rise: -10 }),
  'hand-on-head': still(16, 10, { antennae: -14, rise: 2 }),
  'hands-on-mouth': still(-8, 8, { antennae: -8, rise: 3 }),
  'sneeze-elbow': still(-4, 8, { antennae: 10, rise: 3 }),
  'hands-in-pocket': still(0, 0),
  goalkeeper: still(34, -6, { antennae: 22, rise: -10 }),
  'reach-up': still(30, -4, { antennae: 18, rise: -6 }),
  'head-tilt': still(6, -10, { antennae: -10 }),
};

/** The pose's gesture as it is held, without the gait on top. */
export const insectStill = (pose: Pose): Gesture => POSES[pose];

/** The gait it shows: fluttering when told to (travelling, up in the sky), otherwise at rest, the wings slowly opening and closing. */
export const flutterGaitOf = (motion: AnimalMotion | undefined): FlutterGaitName => (motion === 'flutter' ? 'flutter' : 'idle');

/**
 * The body at this second: the pose's gesture with the gait on top. It always hovers: at rest the wings slowly open and
 * close, fluttering they beat (at most 2 Hz), at the animal's own phase and calmer in gentle motion.
 */
export function insectPoseAt(pose: Pose, motion: AnimalMotion | undefined, { seconds, phase = 0, gentle = false }: GaitTime): InsectPose {
  const [posed, moving] = [POSES[pose], FlutterGait.at(flutterGaitOf(motion), seconds, { phase, gentle })];
  return { ...posed, wingOpen: moving.wingOpen, bodyY: posed.bodyY + moving.bodyY };
}
