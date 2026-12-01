import type { Box, Rectangle } from '../layout/Box.ts';
import type { Figure } from '../layout/CharacterCover.ts';
import type { ShotType } from './ShotType.ts';

/**
 * What a shot sees, in video px: a figure or an element may appear several times, one entry per sampled frame of the
 * shot (first, middle, last). An element with a `head` (an animal extra) has a face, which W2 keeps clear like a figure's;
 * one with a `holder` is in that character's hand.
 */
export type ShotGeometry = Readonly<{ figures: readonly Figure[]; elements: readonly Readonly<{ id: string; box: Box; head?: Box; holder?: string }>[] }>;

/** How much of the frame a region fills: a share of the height and, when given, at most a share of the width. */
export type RegionFill = Readonly<{ height: number; width?: number }>;

/** The region a shot frames (the union of every sampled box of its subject), `undefined` when a subject has no box. */
export type ShotRegion = Readonly<{
  fill: RegionFill;
  region: (who: readonly string[], geometry: ShotGeometry) => Rectangle | undefined;
}>;

/**
 * How far a head's drawing reaches past its box, a share of it per side: fur, ears, hair, a ponytail (about 0.2), a hat
 * and the outline. No frame edge may cut a head as drawn, so a close-up's headroom is this reach too.
 */
export const DRAWN_HEAD = 0.3;
const HEADROOM = DRAWN_HEAD;
const SHOULDERS = 0.45;
const CHEST = 0.55;
/** An insert sees its element with this share of its size free on each side (a hand holding it shows). */
const PROP_ROOM = 0.3;

const rectangleOf = (box: Box): Rectangle => ({ x: box.x, y: box.y, width: box.width, height: box.height });

function unionOf(list: readonly Rectangle[]): Rectangle | undefined {
  if (list.length === 0) return undefined;
  const left = Math.min(...list.map((one) => one.x));
  const top = Math.min(...list.map((one) => one.y));
  const right = Math.max(...list.map((one) => one.x + one.width));
  const bottom = Math.max(...list.map((one) => one.y + one.height));
  return { x: left, y: top, width: right - left, height: bottom - top };
}

/** Head and shoulders: the head, from its drawn reach (0.3 head height) above it to 0.45 head height below. */
const face = ({ head }: Figure): Rectangle => ({
  x: head.x,
  y: head.y - HEADROOM * head.height,
  width: head.width,
  height: head.height * (1 + HEADROOM + SHOULDERS),
});

/** From the head top to 55 % down the body. */
const upperBody = ({ head, body }: Figure): Rectangle =>
  unionOf([rectangleOf(head), { x: body.x, y: body.y, width: body.width, height: body.height * CHEST }]) ?? rectangleOf(head);

/** The union of `part` over every sampled figure of the first `count` characters of `who` (each must have a box). */
function figuresRegion(count: number, part: (figure: Figure) => Rectangle): ShotRegion['region'] {
  return (who, geometry) => {
    const ids = who.slice(0, count);
    const parts = ids.map((id) => geometry.figures.filter((figure) => figure.id === id).map(part));
    if (ids.length < count || parts.some((list) => list.length === 0)) return undefined;
    return unionOf(parts.flat());
  };
}

const padded = (box: Box): Rectangle => ({
  x: box.x - PROP_ROOM * box.width,
  y: box.y - PROP_ROOM * box.height,
  width: box.width * (1 + 2 * PROP_ROOM),
  height: box.height * (1 + 2 * PROP_ROOM),
});

/** The region grown over every box of the elements `who` names (a medium on a holder keeps the prop it holds in frame). */
const withProps = (base: ShotRegion['region']): ShotRegion['region'] => (who, geometry) => {
  const region = base(who, geometry);
  const props = geometry.elements.filter(({ id }) => who.includes(id)).map(({ box }) => rectangleOf(box));
  return region && props.length > 0 ? unionOf([region, ...props]) : region;
};

const elementRegion: ShotRegion['region'] = (who, geometry) =>
  unionOf(geometry.elements.filter((element) => element.id === who[0]).map((element) => padded(element.box)));

/** Head and shoulders, the head about 0.5 of the frame height (0.87 / 1.75). */
const closeUp: ShotRegion = { fill: { height: 0.87 }, region: figuresRegion(1, face) };

/** A region per shot type; `wide` has none (it is the neutral framing). */
export const SHOT_REGIONS: Readonly<Record<ShotType, ShotRegion | undefined>> = {
  wide: undefined,
  close: closeUp,
  reaction: closeUp,
  medium: { fill: { height: 0.75 }, region: withProps(figuresRegion(1, upperBody)) },
  two: { fill: { height: 0.8, width: 0.85 }, region: figuresRegion(2, upperBody) },
  insert: { fill: { height: 0.6, width: 0.8 }, region: elementRegion },
};
