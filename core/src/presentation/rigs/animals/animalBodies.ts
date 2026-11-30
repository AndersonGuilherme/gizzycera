import type { Pose } from '../../../domain/cast/PoseAndExpression.ts';
import { turned, type BodyAnchor, type RigBody } from '../../../domain/character/BodyAnchors.ts';
import { Silhouette } from '../../../domain/drawing/Silhouette.ts';
import type { Point } from '../../../domain/script/SceneElements.ts';
import type { FaceSpot } from './animalLook.ts';

/** What every animal design has that its anchors come from: the body and head outlines and where the face goes. */
export type AnimalShape = Readonly<{ body: string; headPath: string; face: FaceSpot }>;

/**
 * How a held pose moves the anchors, as the rig draws it: the whole body lifted by `lift` (negative is up), after
 * turning `tilt` degrees around `pivot`, the head alone (`head`: a neck turn) or the whole body (a swimmer, an insect).
 */
export type AnimalPosture = Readonly<{ lift: number; tilt: number; pivot: Point; head: boolean }>;

// How far below the point between the eyes the nose sits, in face units: where the four-legged rig draws it. The other
// rigs reuse it (a bird's lands on its upper beak, a fish's and a butterfly's just under the eyes).
const NOSE_DROP = 36;
// How finely the outlines are sampled, in drawing units.
const SPACING = 2;
const HEAD_ANCHORS: ReadonlySet<BodyAnchor> = new Set(['nose', 'head-top']);

type Anchors = Readonly<Partial<Record<BodyAnchor, Point>>>;
type Rest = Readonly<{ anchors: Anchors; width: number }>;

const highest = (points: readonly Point[]): Point => points.reduce((top, point) => (point.y < top.y ? point : top));

// The anchors in the neutral pose, and the body's width.
function restOfShape(shape: AnimalShape): Rest {
  const [face, body] = [shape.face, Silhouette.parse(shape.body).points(SPACING)];
  const xs = body.map(({ x }) => x);
  const anchors = {
    'nose': { x: face.x, y: face.y + NOSE_DROP * face.scale },
    'head-top': highest(Silhouette.parse(shape.headPath).points(SPACING)),
    'back': highest(body),
  };
  return { anchors, width: Math.max(...xs) - Math.min(...xs) };
}

const REST = new Map<AnimalShape, Rest>();
const restOf = (shape: AnimalShape): Rest => REST.get(shape) ?? REST.set(shape, restOfShape(shape)).get(shape)!;

function placed(name: BodyAnchor, point: Point, posture: AnimalPosture): Point {
  const turnsHere = !posture.head || HEAD_ANCHORS.has(name);
  const { x, y } = turnsHere ? turned(point, posture.pivot, posture.tilt) : point;
  return { x, y: y + posture.lift };
}

/**
 * An animal's body: the nose under the eyes, the top of the head and the top of the back (where it is petted), moved by
 * the pose as it is held (the gait on top is the stage's); no arms. `width` is the body's, without the head and the tail.
 */
export function animalBody(shape: AnimalShape, postureOf: (pose: Pose) => AnimalPosture): RigBody {
  const rest = restOf(shape);
  const anchors = (pose: Pose) => {
    const posture = postureOf(pose);
    return Object.fromEntries(Object.entries(rest.anchors).map(([name, point]) => [name, placed(name as BodyAnchor, point, posture)]));
  };
  return { anchors, width: rest.width };
}
