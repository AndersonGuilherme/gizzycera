import { Framing } from '../camera/Framing.ts';
import { Box } from '../layout/Box.ts';
import type { Boxes } from '../layout/Boxes.ts';
import { framedBox } from '../layout/framedBox.ts';
import type { AspectRatio } from '../values/AspectRatio.ts';

/**
 * The frame a shot is cut in: its aspect, the boxes no face may touch (captions, HUDs, big texts, frames) and whether
 * its background is a raster image (made at about the frame's size, so a close zoom would show its pixels).
 */
export type ShotScene = Readonly<{ aspect: AspectRatio; keepOut: Boxes; raster?: boolean }>;

/**
 * What W2 keeps clear: the `subject` boxes stay wholly inside the frame, no face on screen touches the text, and no
 * frame edge cuts through a `whole` box (a cast member's head): each is wholly inside the frame or wholly out of it.
 */
export type Clearance = Readonly<{ subject: readonly Box[]; faces: readonly Box[]; scene: ShotScene; whole?: readonly Box[] }>;

// A shifted box stops this many px clear of what it moves away from (no float rounding into a touch).
const MARGIN = 1;
const EPSILON = 1e-6;

const frameOf = (aspect: AspectRatio): Box => Box.of('frame', { x: 0, y: 0, width: aspect.width(), height: aspect.height() });

const inside = (box: Box, aspect: AspectRatio): boolean =>
  box.x >= -EPSILON && box.y >= -EPSILON && box.x + box.width <= aspect.width() + EPSILON && box.y + box.height <= aspect.height() + EPSILON;

const offText = (box: Box, scene: ShotScene): boolean => scene.keepOut.overlapping(box).length === 0;

/** A subject box clear: wholly in the frame and off the text. */
const subjectClear = (box: Box, scene: ShotScene): boolean => inside(box, scene.aspect) && offText(box, scene);

/** A face clear: off screen, or off the text. */
const faceClear = (box: Box, scene: ShotScene): boolean => !box.overlaps(frameOf(scene.aspect)) || offText(box, scene);

/** A head no edge cuts: wholly inside the frame, or wholly out of it. */
const wholeClear = (box: Box, scene: ShotScene): boolean => !box.overlaps(frameOf(scene.aspect)) || inside(box, scene.aspect);

/** The framed boxes of each kind that are not clear under the framing. */
function unclear(framing: Framing, clearance: Clearance): Box[] {
  const { scene } = clearance;
  const seen = (box: Box): Box => framedBox(box, framing, scene.aspect);
  const subject = clearance.subject.map(seen).filter((box) => !subjectClear(box, scene));
  const whole = (clearance.whole ?? []).map(seen).filter((box) => !wholeClear(box, scene));
  return [...subject, ...clearance.faces.map(seen).filter((box) => !faceClear(box, scene)), ...whole];
}

/** True iff, under the framing, every subject box, every face and every whole head is clear. */
export const isClear = (framing: Framing, clearance: Clearance): boolean => unclear(framing, clearance).length === 0;

/** A span of one axis, `[from, to)`, in screen px. */
type Span = Readonly<{ from: number; to: number }>;

/** Where a box start could go on one axis: past each span that holds it, at either frame edge, or just off screen. */
const startsOf = (size: number, spans: readonly Span[], length: number): number[] =>
  [...spans.flatMap(({ from, to }) => [to + MARGIN, from - MARGIN - size]), 0, length - size, -size - MARGIN, length + MARGIN];

/** The offsets (a share of the frame) that move each box in trouble to one of its starts, on one axis. */
function offsetsOn(axis: 'x' | 'y', framing: Framing, trouble: Readonly<{ boxes: readonly Box[]; scene: ShotScene }>): number[] {
  const { boxes, scene } = trouble;
  const length = axis === 'x' ? scene.aspect.width() : scene.aspect.height();
  return boxes.flatMap((box) => {
    const [start, size] = axis === 'x' ? [box.x, box.width] : [box.y, box.height];
    const spans = scene.keepOut.overlapping(box).map((hit) => (axis === 'x' ? { from: hit.x, to: hit.x + hit.width } : { from: hit.y, to: hit.y + hit.height }));
    return startsOf(size, spans, length).map((target) => framing[axis] + (target - start) / length);
  });
}

/** The framing, moved within its slack (x, y or both) to the nearest offset that clears every box, if any. */
export function shiftedClear(framing: Framing, clearance: Clearance): Framing | undefined {
  const trouble = { boxes: unclear(framing, clearance), scene: clearance.scene };
  const [xs, ys] = [[framing.x, ...offsetsOn('x', framing, trouble)], [framing.y, ...offsetsOn('y', framing, trouble)]];
  const { width, height } = { width: clearance.scene.aspect.width(), height: clearance.scene.aspect.height() };
  const distance = (one: Framing): number => Math.hypot((one.x - framing.x) * width, (one.y - framing.y) * height);
  const candidates = xs.flatMap((x) => ys.map((y) => Framing.of({ ...framing, x, y })));
  return candidates.sort((one, other) => distance(one) - distance(other)).find((candidate) => isClear(candidate, clearance));
}
