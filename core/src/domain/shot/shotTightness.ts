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

/** A close-up on the medium's subject right before or right after it (the cut the two must make visibly). */
const nextToClose = (framed: readonly FramedShot[], index: number): boolean =>
  [framed[index - 1], framed[index + 1]].some((other) => other !== undefined && closeOn(framed[index]!.shot)(other));

// A named medium away from the close is kept as the script asked: with no room under the close, it stays as framed
// rather than vanish into a wide (next to the close, it still turns wide: the cut between the two would not read).
const keptAsAsked = (framed: readonly FramedShot[], index: number): boolean => framed[index]!.shot.named && !nextToClose(framed, index);

function tightened(framed: readonly FramedShot[], index: number, reframe: Reframe): FramedShot {
  const one = framed[index]!;
  const limit = one.shot.type === 'medium' ? limitOf(framed, one.shot) : Infinity;
  if (one.fit.framing.zoom <= limit) return one;
  if (limit >= LOOSEST_MEDIUM) return { ...one, fit: reframe(one, limit) };
  if (keptAsAsked(framed, index)) return one;
  return { ...one, shot: { ...one.shot, type: 'wide', who: [] }, fit: { framing: Framing.neutral(), fell: true } };
}

/**
 * The shots in their order of tightness: a medium frames at most at 0.75 × the zoom of a close-up on the same subject
 * in the same run (fallen or not), reframed there, or as a wide when that is under 1.3, so it reads wider than the close;
 * a named medium with no such room, and no such close-up right before or after it, is kept as framed (the script asked for it).
 */
export function inTightnessOrder(framed: readonly FramedShot[], reframe: Reframe): FramedShot[] {
  return framed.map((_one, index) => tightened(framed, index, reframe));
}
