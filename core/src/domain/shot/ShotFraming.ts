import { Framing } from '../camera/Framing.ts';
import { Box, type Rectangle } from '../layout/Box.ts';
import type { AspectRatio } from '../values/AspectRatio.ts';
import type { PlannedShot } from './ShotInput.ts';
import type { ShotType } from './ShotType.ts';
import { isClear, shiftedClear, type Clearance, type ShotScene } from './shotClearance.ts';
import { DRAWN_HEAD, SHOT_REGIONS, type RegionFill, type ShotGeometry } from './shotRegions.ts';

export type { ShotGeometry } from './shotRegions.ts';
export type { ShotScene } from './shotClearance.ts';

/** `fell` is true when the shot could not be kept as asked: zoomed out or wide. */
export type ShotFit = Readonly<{ framing: Framing; fell: boolean }>;

/** A shot to frame: its type and subject, and (`cap`) a closest zoom tighter than its type's, when given. */
export type CappedShot = Pick<PlannedShot, 'type' | 'who'> & Readonly<{ cap?: number }>;

/** The closest each shot type may zoom (a vector stage stays sharp at any zoom). */
export const SHOT_ZOOM_CAPS: Readonly<Record<ShotType, number>> = { wide: 1, close: 2.2, medium: 1.7, two: 1.6, insert: 4, reaction: 2.2 };
/** On a raster background (an image about the frame's size) no shot zooms closer than this, or its pixels would show. */
export const RASTER_ZOOM_CAP = 2.4;

const ZOOM_STEP = 0.9;
/** Bisections between the last blocked zoom step and the first clear one (to about 1 % of the zoom). */
const REFINE_ROUNDS = 4;
const WIDE: ShotFit = { framing: Framing.neutral(), fell: false };
const FELL: ShotFit = { framing: Framing.neutral(), fell: true };

/** The region a shot fills, and what W2 keeps clear in it. */
type Plan = Clearance & Readonly<{ region: Rectangle }>;

function zoomFor(region: Rectangle, fill: RegionFill, aspect: AspectRatio): number {
  const tall = (fill.height * aspect.height()) / region.height;
  const wide = fill.width === undefined ? Infinity : (fill.width * aspect.width()) / region.width;
  return Math.min(tall, wide);
}

/** The region centre in the middle of the frame, as `SceneCamera` aims. */
function aimed(zoom: number, plan: Plan): Framing {
  const { region, scene } = plan;
  const across = (region.x + region.width / 2) / scene.aspect.width() - 0.5;
  const down = (region.y + region.height / 2) / scene.aspect.height() - 0.5;
  return Framing.of({ zoom, x: -zoom * across, y: -zoom * down, rotation: 0 });
}

function fitAt(zoom: number, plan: Plan): Framing | undefined {
  const framing = aimed(zoom, plan);
  return isClear(framing, plan) ? framing : shiftedClear(framing, plan);
}

function zoomsBelow(zoom: number): number[] {
  const zooms: number[] = [];
  for (let step = zoom * ZOOM_STEP; step > 1; step *= ZOOM_STEP) zooms.push(step);
  return zooms;
}

/** The closest clear framing between a zoom that clears (`clear`) and a closer one that does not (`blocked`), bisected. */
function refined(blocked: number, clear: number, plan: Plan): Framing {
  let [high, low, best] = [blocked, clear, fitAt(clear, plan)!];
  for (let round = 0; round < REFINE_ROUNDS; round += 1) {
    const middle = (high + low) / 2;
    const fit = fitAt(middle, plan);
    [high, low, best] = fit ? [high, middle, fit] : [middle, low, best];
  }
  return best;
}

/** Zoom × 0.9 down to 1 until a framing clears the faces, then refined towards the step before; else wide. */
function zoomedOut(zoom: number, plan: Plan): ShotFit {
  const steps = zoomsBelow(zoom);
  const index = steps.findIndex((step) => fitAt(step, plan) !== undefined);
  if (index < 0) return FELL;
  return { framing: refined(steps[index - 1] ?? zoom, steps[index]!, plan), fell: true };
}

/** The smallest box around both. */
function around(one: Box, other: Box): Box {
  const [left, top] = [Math.min(one.x, other.x), Math.min(one.y, other.y)];
  const [right, bottom] = [Math.max(one.x + one.width, other.x + other.width), Math.max(one.y + one.height, other.y + other.height)];
  return Box.of(one.label, { x: left, y: top, width: right - left, height: bottom - top });
}

/** One box per id: around all its sampled boxes (its envelope over the shot, so the way between samples counts too). */
function joined(boxes: readonly Readonly<{ id: string; box: Box }>[]): Box[] {
  const byId = new Map<string, Box>();
  boxes.forEach(({ id, box }) => {
    const known = byId.get(id);
    byId.set(id, known ? around(known, box) : box);
  });
  return [...byId.values()];
}

/** Every face the shot sees: each figure's head and each animal extra's (cast animals are figures), one envelope each. */
const facesOf = (geometry: ShotGeometry): Box[] => joined([
  ...geometry.figures.map(({ id, head }) => ({ id, box: head })),
  ...geometry.elements.flatMap(({ id, head }) => (head ? [{ id, box: head }] : [])),
]);

/** The boxes a shot frames, one envelope each: its characters' heads, or its element (an insert). */
const subjectOf = (who: readonly string[], geometry: ShotGeometry): Box[] => joined([
  ...geometry.figures.filter(({ id }) => who.includes(id)).map(({ id, head }) => ({ id, box: head })),
  ...geometry.elements.filter(({ id }) => who.includes(id)).map(({ id, box }) => ({ id, box })),
]);

/** One of each box (a still stage gives the same box at every sample). */
const distinct = (boxes: readonly Box[]): Box[] => [...new Map(boxes.map((box) => [`${box.x} ${box.y} ${box.width} ${box.height}`, box])).values()];

/**
 * A head as drawn (`DRAWN_HEAD` past its box on each side), within the stage: no framing shows past the stage, so a head
 * the stage edge already cuts (a character at the edge, as the wide shows it) asks no more than the stage has.
 */
function drawn(head: Box, aspect: AspectRatio): Box {
  const [left, top] = [Math.max(0, head.x - DRAWN_HEAD * head.width), Math.max(0, head.y - DRAWN_HEAD * head.height)];
  const [right, bottom] = [Math.min(aspect.width(), head.x + head.width * (1 + DRAWN_HEAD)), Math.min(aspect.height(), head.y + head.height * (1 + DRAWN_HEAD))];
  return right > left && bottom > top ? Box.of(head.label, { x: left, y: top, width: right - left, height: bottom - top }) : head;
}

/**
 * The heads no frame edge may cut, as drawn, at each sample (a walk in or out crosses an edge between them): every cast
 * member's, and in a shot on a prop (an insert, or a medium on its holder) every animal's too.
 */
function wholeOf(who: readonly string[], geometry: ShotGeometry, aspect: AspectRatio): Box[] {
  const onProp = geometry.elements.some(({ id }) => who.includes(id));
  const animals = onProp ? geometry.elements.flatMap(({ head }) => (head ? [head] : [])) : [];
  return distinct([...geometry.figures.map(({ head }) => head), ...animals]).map((head) => drawn(head, aspect));
}

const capOf = (shot: CappedShot, scene: ShotScene): number =>
  Math.min(SHOT_ZOOM_CAPS[shot.type], shot.cap ?? Infinity, scene.raster ? RASTER_ZOOM_CAP : Infinity);

/**
 * The framing of a planned shot (W2): its region filled as its type asks, capped by `SHOT_ZOOM_CAPS` (and `cap`, and
 * `RASTER_ZOOM_CAP` on a raster background), and centred. The subject stays wholly inside the frame and off the text;
 * every other face stays off the text, and no frame edge cuts a cast member's head (nor, in a shot on a prop, any
 * face): each is wholly in or wholly out. When that fails: shift x and y within the slack, else zoom out, else wide
 * (`fell`). A subject with no box gives wide (`fell`).
 */
export function frameShot(shot: CappedShot, geometry: ShotGeometry, scene: ShotScene): ShotFit {
  const rule = SHOT_REGIONS[shot.type];
  if (!rule) return WIDE;
  const region = rule.region(shot.who, geometry);
  if (!region) return FELL;
  const plan: Plan = { region, faces: facesOf(geometry), subject: subjectOf(shot.who, geometry), scene, whole: wholeOf(shot.who, geometry, scene.aspect) };
  const zoom = Math.max(1, Math.min(capOf(shot, scene), zoomFor(region, rule.fill, scene.aspect)));
  const asked = fitAt(zoom, plan);
  return asked ? { framing: asked, fell: false } : zoomedOut(zoom, plan);
}
