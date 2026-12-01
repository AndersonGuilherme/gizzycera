import type { Pose } from '../../../domain/cast/PoseAndExpression.ts';
import { ArmGeometry } from '../../../domain/character/ArmGeometry.ts';
import { sided, turned, type ArmSide, type BodyAnchor, type RigBody } from '../../../domain/character/BodyAnchors.ts';
import { HandReach, type ArmChain, type JointAngles } from '../../../domain/character/HandReach.ts';
import type { Rectangle } from '../../../domain/layout/Box.ts';
import type { StanceData } from '../../../domain/scenario/Stance.ts';
import type { Point } from '../../../domain/script/SceneElements.ts';
import { FEET, VIEW_BOX } from '../gizzy/measures.ts';
import { ART_SCALE, toRig } from './kidFrame.ts';
import type { KidMeasures } from './kidMeasures.ts';

const SIDES: readonly ArmSide[] = ['left', 'right'];

/** The arm chains in rig units, turning the way the Gizzy arms do (`rotate(-side · angle)`). */
export function kidChains(measures: KidMeasures): Readonly<Record<ArmSide, ArmChain>> {
  const unit = ART_SCALE * measures.height;
  const chain = (side: ArmSide): ArmChain => ({
    shoulder: toRig(measures.shoulders[side], measures.height), upper: measures.arm.upper * unit, fore: measures.arm.fore * unit, turn: side === 'left' ? -1 : 1,
  });
  return { left: chain('left'), right: chain('right') };
}

function armAngles(pose: Pose, side: ArmSide): JointAngles {
  const { shoulder, elbow, foreshortening } = ArmGeometry.for(pose)[side];
  return { shoulder, elbow, foreshortening };
}

// A head point as drawn in a pose: turned with the head at the neck, then sunk by the pose's dip.
function headPoint(point: Point, pose: Pose, measures: KidMeasures): Point {
  const { headTilt, headDip = 0 } = ArmGeometry.for(pose);
  const tilted = turned(toRig(point, measures.height), toRig(measures.neck, measures.height), headTilt);
  return { x: tilted.x, y: tilted.y + headDip };
}

function anchorsOf(measures: KidMeasures, pose: Pose): Partial<Record<BodyAnchor, Point>> {
  const { head, nose, cheeks, torso, shoulders, height } = measures;
  const chains = kidChains(measures);
  const middle = (torso.top + torso.bottom) / 2;
  const face = { nose, 'head-top': { x: head.center.x, y: head.top }, 'cheek-left': cheeks.left, 'cheek-right': cheeks.right };
  const facePoints = Object.fromEntries(Object.entries(face).map(([name, point]) => [name, headPoint(point, pose, measures)]));
  const trunk = { 'shoulder-left': toRig(shoulders.left, height), 'shoulder-right': toRig(shoulders.right, height), belly: toRig({ x: 0, y: middle }, height), back: toRig({ x: torso.left, y: middle }, height) };
  const hands = Object.fromEntries(SIDES.map((side) => [sided('hand', side), HandReach.of(armAngles(pose, side), chains[side])]));
  return { ...facePoints, ...trunk, ...hands };
}

/** A rectangle of the art in rig units. */
export function rigRectangle(rectangle: Rectangle, height: number): Rectangle {
  const corner = toRig(rectangle, height);
  return { x: corner.x, y: corner.y, width: rectangle.width * ART_SCALE * height, height: rectangle.height * ART_SCALE * height };
}

// The head's box: its circle up to its highest point (hair, ears, the bow).
function headBox(measures: KidMeasures): Rectangle {
  const { center, radius, top } = measures.head;
  return rigRectangle({ x: center.x - radius, y: top, width: 2 * radius, height: center.y + radius - top }, measures.height);
}

/** The kid's body for the stage: anchors per pose, the arm chains, its width, face and head. */
export function kidBody(measures: KidMeasures): RigBody {
  const width = (measures.torso.right - measures.torso.left) * ART_SCALE * measures.height;
  const box = headBox(measures);
  return { anchors: (pose) => anchorsOf(measures, pose), arms: kidChains(measures), armAngles, width, face: rigRectangle(measures.face, measures.height), headBox: box, fullHeadBox: box };
}

/** Where the kid stands: the Gizzy frame, its head box, and how high it reaches. */
export function kidStance(measures: KidMeasures): StanceData {
  const head = headBox(measures);
  return { viewBox: VIEW_BOX, feet: { x: 200, y: FEET.y }, head, top: head.y };
}
