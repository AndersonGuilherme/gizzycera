import type { ArmSide, BodyAnchor, RigBody } from '../character/BodyAnchors.ts';
import { bodyPoint } from '../character/ReachedHand.ts';
import { armLength } from '../character/ReachSolver.ts';
import type { Rectangle } from '../layout/Box.ts';
import type { Spot } from '../scenario/Placement.ts';
import type { Stance } from '../scenario/Stance.ts';
import type { Point } from '../script/SceneElements.ts';
import type { Posture } from './Postures.ts';

/** Where an arm hangs from (px) and how long it reaches (px). */
export type ArmSpan = Readonly<{ shoulder: Point; length: number }>;
/**
 * A drawn body as another character's hand reaches it, in px at its base spot (an animal: at the spot it is given), in
 * the posture's side, lifted as it floats: its anchors, its arms (absent: armless), its width and height, its head's
 * width, the box of its head (with what is drawn over it: headwear, the hair's cap), of its whole head (all its hair
 * too), of its skull alone and of its face (eyes to mouth; absent: none to keep clear); `seeThrough`: what is behind it
 * shows through.
 */
export type FigureBody = Readonly<{
  rig: string; anchor: (name: BodyAnchor) => Point | undefined; arms?: Readonly<Record<ArmSide, ArmSpan>>; width: number; height: number; head: number;
  headBox: Rectangle; fullHead: Rectangle; skull: Rectangle; face?: Rectangle; seeThrough?: boolean;
}>;

/** A rig's body and where it draws; `lift` (rig units, negative: up) is how high it floats at rest. */
export type Drawing = Readonly<{ rig: string; body: RigBody; stance: Stance; lift?: number }>;

const lifted = (point: Point, lift: number): Point => ({ x: point.x, y: point.y + lift });

/** A rig rectangle (rig units) in px on a spot: the box around its corners (a mirrored drawing swaps them). */
function boxOn(drawing: Drawing, spot: Spot, box: Rectangle): Rectangle {
  const lift = drawing.lift ?? 0;
  const [from, to] = [{ x: box.x, y: box.y + lift }, { x: box.x + box.width, y: box.y + box.height + lift }].map((corner) => drawing.stance.pointFor(spot, corner));
  return { x: Math.min(from!.x, to!.x), y: Math.min(from!.y, to!.y), width: Math.abs(to!.x - from!.x), height: Math.abs(to!.y - from!.y) };
}

/** The box around two boxes. */
function union(one: Rectangle, other: Rectangle): Rectangle {
  const [x, y] = [Math.min(one.x, other.x), Math.min(one.y, other.y)];
  return { x, y, width: Math.max(one.x + one.width, other.x + other.width) - x, height: Math.max(one.y + one.height, other.y + other.height) - y };
}

/** The head's boxes in px: the skull (the stance's head), with what is drawn over it, and with all its hair. */
function headsOf(drawing: Drawing, placed: Spot): Readonly<{ skull: Rectangle; headBox: Rectangle; fullHead: Rectangle }> {
  const box = drawing.stance.headBoxFor(placed);
  const skull = { x: box.x, y: box.y + (drawing.lift ?? 0) * drawing.stance.frameFor(placed).unit, width: box.width, height: box.height };
  const around = (rig: Rectangle | undefined) => (rig === undefined ? skull : union(boxOn(drawing, placed, rig), skull));
  return { skull, headBox: around(drawing.body.headBox), fullHead: around(drawing.body.fullHeadBox ?? drawing.body.headBox) };
}

/** A rig body drawn on a spot (its side the posture's), in px. */
export function figureBodyOf(drawing: Drawing, spot: Spot, posture: Posture): FigureBody {
  const { body, stance, lift = 0 } = drawing;
  const placed = { ...spot, side: posture.side ?? spot.side };
  const frame = stance.frameFor(placed);
  const anchor = (name: BodyAnchor) => {
    const point = bodyPoint(body, posture, { anchor: name, frame });
    return point && stance.pointFor(placed, lifted(point, lift));
  };
  const span = (side: ArmSide): ArmSpan => ({ shoulder: stance.pointFor(placed, lifted(body.arms![side].shoulder, lift)), length: armLength(body.arms![side]) * frame.unit });
  const arms = body.arms && { arms: { left: span('left'), right: span('right') } };
  const heads = headsOf(drawing, placed);
  const face = body.face && { face: boxOn(drawing, placed, body.face) };
  const seeThrough = body.seeThrough && { seeThrough: true };
  return { rig: drawing.rig, anchor, ...arms, width: body.width * frame.unit, height: placed.height, head: heads.skull.width, ...heads, ...face, ...seeThrough };
}

const movedPoint = (point: Point, by: Point): Point => ({ x: point.x + by.x, y: point.y + by.y });
const movedBox = (box: Rectangle, by: Point): Rectangle => ({ ...box, x: box.x + by.x, y: box.y + by.y });
const movedSpan = (span: ArmSpan, by: Point): ArmSpan => ({ ...span, shoulder: movedPoint(span.shoulder, by) });

/** The body drawn `by` px away (its anchors, arms and boxes moved). */
export function movedBody(body: FigureBody, by: Point): FigureBody {
  const anchor = (name: BodyAnchor) => {
    const point = body.anchor(name);
    return point && movedPoint(point, by);
  };
  const arms = body.arms && { arms: { left: movedSpan(body.arms.left, by), right: movedSpan(body.arms.right, by) } };
  const face = body.face && { face: movedBox(body.face, by) };
  return { ...body, anchor, ...arms, headBox: movedBox(body.headBox, by), fullHead: movedBox(body.fullHead, by), skull: movedBox(body.skull, by), ...face };
}
