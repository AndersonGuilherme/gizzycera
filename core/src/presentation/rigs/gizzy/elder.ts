import { turned, type BodyAnchor, type RigBody } from '../../../domain/character/BodyAnchors.ts';
import type { Rectangle } from '../../../domain/layout/Box.ts';
import type { StanceData } from '../../../domain/scenario/Stance.ts';
import type { Point } from '../../../domain/script/SceneElements.ts';
import { FEET, HEAD } from './measures.ts';

/** How far an elder leans forward, in degrees, around the point between the feet (the body's pivot). */
export const ELDER_LEAN = 3;
/** The point the lean turns around: between the soles. */
export const LEAN_PIVOT: Point = { x: 200, y: FEET.y };

/** The lean of a look: an elder's, or none. */
export const leanOf = (look: Readonly<{ elder: boolean }>): number => (look.elder ? ELDER_LEAN : 0);

// The head's center after the lean: the head's boxes move as far as it does.
function headShift(lean: number): Point {
  const center = turned(HEAD, LEAN_PIVOT, lean);
  return { x: center.x - HEAD.x, y: center.y - HEAD.y };
}

const shifted = (box: Rectangle | undefined, shift: Point): Rectangle | undefined =>
  box && { ...box, x: box.x + shift.x, y: box.y + shift.y };

function leanedAnchors(anchors: RigBody['anchors'], lean: number): RigBody['anchors'] {
  return (pose) => Object.fromEntries(Object.entries(anchors(pose)).map(([name, point]) => [name, turned(point, LEAN_PIVOT, lean)])) as Partial<Record<BodyAnchor, Point>>;
}

/**
 * The body as an elder draws it: every anchor (the hands too) turned by the lean, the head's boxes and the face moved with
 * the head. The arm chains stay as they are: the arms are drawn inside the lean. No lean: the same body.
 */
export function leanedBody(body: RigBody, lean: number): RigBody {
  if (lean === 0) return body;
  const shift = headShift(lean);
  const boxes = { headBox: shifted(body.headBox, shift), fullHeadBox: shifted(body.fullHeadBox, shift), face: shifted(body.face, shift) };
  return { ...body, ...boxes, anchors: leanedAnchors(body.anchors, lean) };
}

/** The stance with its head box moved with the lean (its top stays: the lean lowers the head a hair, never raises it). */
export function leanedStance(stance: StanceData, lean: number): StanceData {
  if (lean === 0) return stance;
  return { ...stance, head: shifted(stance.head, headShift(lean)) };
}
