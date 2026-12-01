import { Framing } from '../camera/Framing.ts';
import type { ShotFit } from './ShotFraming.ts';
import type { PlannedShot } from './ShotInput.ts';
import type { ShotType } from './ShotType.ts';

/** A planned shot spanning `[shot.from, to)` and how it frames. */
export type FramedShot = Readonly<{ shot: PlannedShot; to: number; fit: ShotFit }>;
/** Frames a shot again with its zoom at most `cap` (still clear of the text). */
export type Reframe = (framed: FramedShot, cap: number) => ShotFit;

const CLOSE_UPS: ReadonlySet<ShotType> = new Set(['close', 'reaction']);
/** A medium frames at most this share of a close-up's zoom on its subject, so it reads visibly wider (a cut of over 1.3×). */
const MEDIUM_SHARE = 0.75;
/** A medium bounded under this zoom no longer reads as a medium: it becomes a wide. */
const LOOSEST_MEDIUM = 1.3;

const closeOn = (medium: PlannedShot) => ({ shot }: FramedShot): boolean =>
  CLOSE_UPS.has(shot.type) && shot.sceneKey === medium.sceneKey && shot.who[0] === medium.who[0];

/** The closest a medium may zoom: 0.75 × the zoom of a close-up on its subject in its run. */
function limitOf(framed: readonly FramedShot[], medium: PlannedShot): number {
  const zooms = framed.filter(closeOn(medium)).map(({ fit }) => fit.framing.zoom * MEDIUM_SHARE);
  return Math.min(Infinity, ...zooms);
}

function tightened(one: FramedShot, framed: readonly FramedShot[], reframe: Reframe): FramedShot {
  const limit = one.shot.type === 'medium' ? limitOf(framed, one.shot) : Infinity;
  if (one.fit.framing.zoom <= limit) return one;
  // A named medium is kept as the script asked: with no room under the close, it stays as framed rather than vanish into a wide.
  if (limit < LOOSEST_MEDIUM && one.shot.named) return one;
  if (limit < LOOSEST_MEDIUM) return { ...one, shot: { ...one.shot, type: 'wide', who: [] }, fit: { framing: Framing.neutral(), fell: true } };
  return { ...one, fit: reframe(one, limit) };
}

/**
 * The shots in their order of tightness: a medium frames at most at 0.75 × the zoom of a close-up on the same subject
 * in the same run (fallen or not), reframed there, or as a wide when that is under 1.3, so it reads wider than the close;
 * a named medium with no such room is kept as framed (the script asked for it).
 */
export function inTightnessOrder(framed: readonly FramedShot[], reframe: Reframe): FramedShot[] {
  return framed.map((one) => tightened(one, framed, reframe));
}
