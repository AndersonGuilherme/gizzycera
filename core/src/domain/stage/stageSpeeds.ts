import type { MotionMode } from '../camera/MotionMode.ts';
import { ELEMENT_MOTION_LIMITS } from '../safety/ElementMotion.ts';
import type { Point } from '../script/SceneElements.ts';
import type { AspectRatio } from '../values/AspectRatio.ts';
import { FPS } from './stageFlight.ts';
import type { StageFrames } from './StageFrames.ts';
import type { PlannedMove } from './StageView.ts';

/** An element's fastest step between two frames (`frame` → `frame + 1`) as a share of the §7 cap of the move drawing it. */
export type FastStep = Readonly<{ who: string; frame: number; share: number }>;
/** The run's drawing: its aspect and motion, and the last frame to judge. */
export type SpeedContext = Readonly<{ aspect: AspectRatio; motion: MotionMode; until: number }>;

/** An element as drawn at one frame; `resting` in a hand, it goes with its holder (whose feet are judged themselves). */
type Drawn = Readonly<{ who: string; point: Point; resting: boolean }>;

// A step within a hair of its cap is at it: the engine eases right up to the cap.
const SLACK = 1e-6;
const { travelPerSecond, throwPeakPerSecond, gentleShare } = ELEMENT_MOTION_LIMITS;

/** Each prop's ground, each animal's and each character's feet, by kind and id (two kinds may share an id). */
function drawnAt(track: StageFrames, frame: number): Map<string, Drawn> {
  const view = track.at(frame);
  const props = view.props.map((prop) => [`prop ${prop.id}`, { who: prop.id, point: prop.ground, resting: prop.heldBy !== undefined && !prop.moving }] as const);
  const extras = view.extras.map(({ id, spot }) => [`extra ${id}`, { who: id, point: { x: spot.x, y: spot.y }, resting: false }] as const);
  const feet = [...track.feet(frame)].map(([who, point]) => [`character ${who}`, { who, point, resting: false }] as const);
  return new Map([...props, ...extras, ...feet]);
}

/** The cap at `frame` in px per frame: of the move drawing the element then, the travel cap when none does. */
function capAt(moves: readonly PlannedMove[], frame: number, context: SpeedContext): number {
  const drawing = moves.filter(({ start }) => start <= frame).at(-1);
  const throwing = drawing !== undefined && frame < drawing.start + drawing.frames && drawing.kind === 'throw';
  const share = context.motion === 'gentle' ? gentleShare : 1;
  return ((throwing ? throwPeakPerSecond : travelPerSecond) * share * context.aspect.width()) / FPS;
}

const movesByWho = (moves: readonly PlannedMove[]): Map<string, PlannedMove[]> =>
  new Map([...new Set(moves.map(({ who }) => who))].map((who) => [who, moves.filter((move) => move.who === who)]));

type Step = Readonly<{ before: Drawn | undefined; now: Drawn; frame: number }>;

function shareOf({ before, now, frame }: Step, moves: ReadonlyMap<string, readonly PlannedMove[]>, context: SpeedContext): number {
  if (before === undefined || (before.resting && now.resting)) return 0;
  const step = Math.hypot(now.point.x - before.point.x, now.point.y - before.point.y);
  return step / capAt(moves.get(now.who) ?? [], frame, context);
}

/**
 * The fastest step of each element over the run's frames `0..until` that goes faster than the §7 cap of the move drawing
 * it (spec §7 per frame: a jump is a step over the cap), in the order the elements first step too fast.
 */
export function fastSteps(track: StageFrames, context: SpeedContext): FastStep[] {
  const moves = movesByWho(track.moves());
  const frames = Array.from({ length: Math.max(0, context.until) + 1 }, (_empty, frame) => drawnAt(track, frame));
  const worst = new Map<string, FastStep>();
  frames.slice(1).forEach((drawn, frame) => drawn.forEach((now, key) => {
    const share = shareOf({ before: frames[frame]!.get(key), now, frame }, moves, context);
    if (share > 1 + SLACK && share > (worst.get(key)?.share ?? 0)) worst.set(key, { who: now.who, frame, share });
  }));
  return [...worst.values()];
}
