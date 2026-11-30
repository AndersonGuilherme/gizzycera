import { Framing } from '../camera/Framing.ts';
import type { ShotFit } from './ShotFraming.ts';
import type { ShotType } from './ShotType.ts';
import type { FramedShot } from './shotTightness.ts';

/** Frames a shot again (its type changed to its alternate). */
export type Refit = (framed: FramedShot) => ShotFit;

/** A shot zoomed closer than the wide by less than this reads as the wide: no shot of its own. */
export const VISIBLE_ZOOM = 1.3;
/** Two shots in a row differ visibly when their zooms differ by at least this ratio… */
const ZOOM_JUMP = 1.3;
/** …or the stage point at the frame centre moves by at least this share of the frame. */
const CENTRE_JUMP = 0.1;

/** The alternate of a shot that does not read as its own: a close-up opens to a medium on its subject. */
const ALTERNATES: Partial<Record<ShotType, ShotType>> = { close: 'medium', reaction: 'medium' };

/** The stage point at the frame centre, as a share of the frame from its middle. */
const centreOf = (framing: Framing): readonly [number, number] => [-framing.x / framing.zoom, -framing.y / framing.zoom];

function nearCopy(one: Framing, other: Framing): boolean {
  const ratio = Math.max(one.zoom, other.zoom) / Math.min(one.zoom, other.zoom);
  const [[x, y], [otherX, otherY]] = [centreOf(one), centreOf(other)];
  return ratio < ZOOM_JUMP && Math.hypot(x - otherX, y - otherY) < CENTRE_JUMP;
}

/** True iff a shot reads as its own: a wide, or zoomed at least 1.3 and no near copy of `previous` (the shot before in its run). */
export function isVisible(fit: ShotFit, type: ShotType, previous?: Framing): boolean {
  if (type === 'wide') return true;
  if (fit.framing.zoom < VISIBLE_ZOOM) return false;
  return previous === undefined || !nearCopy(fit.framing, previous);
}

const asWide = (framed: FramedShot): FramedShot =>
  ({ ...framed, shot: { ...framed.shot, type: 'wide', who: [] }, fit: { framing: Framing.neutral(), fell: true } });

/** The shot as it is when it reads as its own, else its alternate when that does, else a wide (which may merge away). */
function visible(framed: FramedShot, before: FramedShot | undefined, refit: Refit): FramedShot {
  const previous = before?.shot.sceneKey === framed.shot.sceneKey ? before.fit.framing : undefined;
  if (isVisible(framed.fit, framed.shot.type, previous)) return framed;
  const type = ALTERNATES[framed.shot.type];
  if (type === undefined) return asWide(framed);
  const alternate = { ...framed, shot: { ...framed.shot, type } };
  const fit = refit(alternate);
  return isVisible(fit, type, previous) ? { ...alternate, fit } : asWide(framed);
}

/**
 * The visible-cut rule: two shots in a row differ visibly. A non-wide shot under 1.3, or within 1.3× the zoom of the
 * shot before in its run with its centre within 10 % of it, takes its alternate (a close-up opens to a medium) or turns
 * wide. Apply after `inTightnessOrder`.
 */
export function visibleShots(framed: readonly FramedShot[], refit: Refit): FramedShot[] {
  return framed.reduce<FramedShot[]>((kept, one) => [...kept, visible(one, kept.at(-1), refit)], []);
}
