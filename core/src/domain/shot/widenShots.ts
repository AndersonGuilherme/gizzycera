import type { Box } from '../layout/Box.ts';
import type { ShotLens, ShotSpan } from './insertShots.ts';
import type { ShotFit } from './ShotFraming.ts';
import type { PlannedShot } from './ShotInput.ts';
import type { ShotGeometry } from './shotRegions.ts';
import type { ShotType } from './ShotType.ts';
import type { FramedShot } from './shotTightness.ts';

const centreOf = (box: Box): readonly [number, number] => [box.x + box.width / 2, box.y + box.height / 2];

/** The cast member whose head is nearest `who`'s (in the shot's first sample), if any. */
function partnerOf(who: string | undefined, along: ShotGeometry): string | undefined {
  const head = along.figures.find(({ id }) => id === who)?.head;
  if (head === undefined) return undefined;
  const [x, y] = centreOf(head);
  const distance = (other: Box): number => Math.hypot(centreOf(other)[0] - x, centreOf(other)[1] - y);
  return along.figures.filter(({ id }) => id !== who).sort((one, other) => distance(one.head) - distance(other.head))[0]?.id;
}

type Wider = (shot: PlannedShot, along: () => ShotGeometry) => PlannedShot | undefined;

const toMedium: Wider = (shot) => ({ ...shot, type: 'medium', who: shot.who.slice(0, 1) });

const toTwo: Wider = (shot, along) => {
  const partner = partnerOf(shot.who[0], along());
  return partner === undefined ? undefined : { ...shot, type: 'two', who: [shot.who[0]!, partner] };
};

/** The next wider shot of each type (`undefined`: the wide). */
const WIDER: Readonly<Record<ShotType, Wider>> = {
  close: toMedium, reaction: toMedium, medium: toTwo, two: () => undefined, insert: () => undefined, wide: () => undefined,
};

/** No framing at any zoom kept every head whole and every face off the text. */
const unframed = ({ shot, fit }: Readonly<{ shot: PlannedShot; fit: ShotFit }>): boolean => shot.type !== 'wide' && fit.fell && fit.framing.zoom === 1;

/**
 * A shot that finds no framing (W2: no zoom keeps the subject in, every face off the text and every cast head whole)
 * opens up its widen chain, close → medium → two (with the nearest cast member) → wide, until one frames.
 */
export function widened(lens: ShotLens, framed: FramedShot): FramedShot {
  if (!unframed(framed)) return framed;
  const span: ShotSpan = framed;
  const shot = WIDER[framed.shot.type](framed.shot, () => lens.along(span)) ?? { ...framed.shot, type: 'wide', who: [] };
  return widened(lens, { shot, to: framed.to, fit: lens.fit({ shot, to: framed.to }) });
}
