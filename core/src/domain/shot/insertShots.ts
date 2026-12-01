import type { Box } from '../layout/Box.ts';
import type { ShotFit } from './ShotFraming.ts';
import type { PlannedShot } from './ShotInput.ts';
import type { ShotType } from './ShotType.ts';
import type { ShotGeometry } from './shotRegions.ts';
import type { FramedShot } from './shotTightness.ts';

/** An insert whose element fills less than this share of the frame height does not read (a speck in the sky): it falls back. */
export const INSERT_FLOOR = 0.12;

/** A planned shot and where it ends. */
export type ShotSpan = Pick<FramedShot, 'shot' | 'to'>;

/**
 * How a shot is seen and framed: `along`, its geometry at its samples; `seen`, the geometry it frames (an insert's
 * element at its moment); `fit`, its framing; `height`, the frame height in px.
 */
export type ShotLens = Readonly<{
  along: (span: ShotSpan) => ShotGeometry; seen: (span: ShotSpan) => ShotGeometry; fit: (span: ShotSpan) => ShotFit; height: number;
}>;

/** Where a shot names the prop it frames: an insert first, a medium on a prop's holder second. */
const PROP_SLOTS: Partial<Record<ShotType, number>> = { insert: 0, medium: 1 };

/** The prop a shot frames at one moment (an insert's element, the prop of a medium on its holder), if any. */
export function propOf(shot: Pick<PlannedShot, 'type' | 'who'>): string | undefined {
  const slot = PROP_SLOTS[shot.type];
  return slot === undefined ? undefined : shot.who[slot];
}

const isAutomaticInsert = (shot: PlannedShot): boolean => shot.type === 'insert' && !shot.named;

/** The character holding the element in a sampled frame of the shot (the first found), if any. */
const holderOf = (element: string | undefined, along: ShotGeometry): string | undefined =>
  along.elements.find(({ id, holder }) => id === element && holder !== undefined)?.holder;

/** An automatic insert on a held prop frames its holder instead: a medium with the prop in frame (the head wholly inside). */
function heldShot(lens: ShotLens, planned: ShotSpan): PlannedShot {
  if (!isAutomaticInsert(planned.shot)) return planned.shot;
  const along = lens.along(planned);
  const [element, holder] = [planned.shot.who[0]!, holderOf(planned.shot.who[0], along)];
  const shown = along.figures.some(({ id }) => id === holder);
  return shown ? { ...planned.shot, type: 'medium', who: [holder!, element] } : planned.shot;
}

/** The share of the frame height the element fills at the zoom, where the insert looks (its tallest box there). */
const shareOf = (element: string | undefined, seen: ShotGeometry, zoom: number): number =>
  Math.max(0, ...seen.elements.filter(({ id }) => id === element).map(({ box }) => box.height * zoom));

const centreDistance = (one: Box, other: Box): number =>
  Math.hypot(one.x + one.width / 2 - other.x - other.width / 2, one.y + one.height / 2 - other.y - other.height / 2);

/** The character whose body is nearest the element where the insert looks. */
function nearestTo(element: string | undefined, seen: ShotGeometry): string | undefined {
  const box = seen.elements.find(({ id }) => id === element)?.box;
  if (box === undefined) return undefined;
  return [...seen.figures].sort((one, other) => centreDistance(one.body, box) - centreDistance(other.body, box))[0]?.id;
}

/** What an insert too small to read becomes: an automatic one the wide; a named one a medium on the character nearest its element. */
function fallbackOf(shot: PlannedShot, seen: ShotGeometry): PlannedShot {
  const nearest = shot.named ? nearestTo(shot.who[0], seen) : undefined;
  return nearest === undefined ? { ...shot, type: 'wide', who: [] } : { ...shot, type: 'medium', who: [nearest] };
}

/**
 * A planned shot framed, its insert settled: an automatic insert on a held prop frames its holder (a held prop matters
 * with whoever holds it), and an insert whose element fills under `INSERT_FLOOR` of the frame height at its zoom falls back.
 */
export function framedShot(lens: ShotLens, planned: ShotSpan): FramedShot {
  const span: ShotSpan = { shot: heldShot(lens, planned), to: planned.to };
  const fit = lens.fit(span);
  if (span.shot.type !== 'insert') return { ...span, fit };
  const seen = lens.seen(span);
  if (shareOf(span.shot.who[0], seen, fit.framing.zoom) >= INSERT_FLOOR * lens.height) return { ...span, fit };
  const shot = fallbackOf(span.shot, seen);
  return { shot, to: span.to, fit: lens.fit({ shot, to: span.to }) };
}
