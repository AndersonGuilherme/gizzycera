import { Framing } from '../camera/Framing.ts';
import type { ShotFit } from './ShotFraming.ts';
import type { PlannedShot } from './ShotInput.ts';
import type { ShotType } from './ShotType.ts';

/** A planned shot spanning `[shot.from, to)` and how it frames. */
export type FramedShot = Readonly<{ shot: PlannedShot; to: number; fit: ShotFit }>;
/** Frames a shot again with its zoom at most `cap` (still clear of the text). */
export type Reframe = (framed: FramedShot, cap: number) => ShotFit;

const CLOSE_UPS: ReadonlySet<ShotType> = new Set(['close', 'reaction']);
/** A close that zoomed out to clear a face bounds the medium on its subject to this share of its zoom. */
const FELL_SHARE = 0.85;
/** A medium bounded under this zoom no longer reads as a medium: it becomes a wide. */
const LOOSEST_MEDIUM = 1.1;

const closeOn = (medium: PlannedShot) => ({ shot }: FramedShot): boolean =>
  CLOSE_UPS.has(shot.type) && shot.sceneKey === medium.sceneKey && shot.who[0] === medium.who[0];

/** The closest a medium may zoom: no closer than a close-up on its subject in its run, 0.85 × it when that close fell. */
function limitOf(framed: readonly FramedShot[], medium: PlannedShot): number {
  const zooms = framed.filter(closeOn(medium)).map(({ fit }) => fit.framing.zoom * (fit.fell ? FELL_SHARE : 1));
  return Math.min(Infinity, ...zooms);
}

function tightened(one: FramedShot, framed: readonly FramedShot[], reframe: Reframe): FramedShot {
  const limit = one.shot.type === 'medium' ? limitOf(framed, one.shot) : Infinity;
  if (one.fit.framing.zoom <= limit) return one;
  if (limit < LOOSEST_MEDIUM) return { ...one, shot: { ...one.shot, type: 'wide', who: [] }, fit: { framing: Framing.neutral(), fell: true } };
  return { ...one, fit: reframe(one, limit) };
}

/**
 * The shots in their order of tightness: a medium never frames closer than a close-up on the same subject in the same
 * run. When that close-up fell (zoomed out to keep a face clear), the medium is reframed at most at 0.85 × its zoom, or
 * as a wide when that is under 1.1, so the medium still reads wider than the close.
 */
export function inTightnessOrder(framed: readonly FramedShot[], reframe: Reframe): FramedShot[] {
  return framed.map((one) => tightened(one, framed, reframe));
}
