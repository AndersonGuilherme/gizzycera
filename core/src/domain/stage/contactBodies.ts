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
 * width, the box of its head (with what is drawn over it: headwear, the hair's cap), of its skull alone and of its face
 * (eyes to mouth; absent: none to keep clear).
 */
export type FigureBody = Readonly<{
  rig: string; anchor: (name: BodyAnchor) => Point | undefined; arms?: Readonly<Record<ArmSide, ArmSpan>>; width: number; height: number; head: number;
  headBox: Rectangle; skull: Rectangle; face?: Rectangle;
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
  const box = stance.headBoxFor(placed);
  const own = { x: box.x, y: box.y + lift * frame.unit, width: box.width, height: box.height };
  const headBox = body.headBox === undefined ? own : union(boxOn(drawing, placed, body.headBox), own);
  const face = body.face && { face: boxOn(drawing, placed, body.face) };
  return { rig: drawing.rig, anchor, ...arms, width: body.width * frame.unit, height: placed.height, head: box.width, headBox, skull: own, ...face };
}
