import type { BodyAnchor, RigBody } from '../../../domain/character/BodyAnchors.ts';
import { Silhouette } from '../../../domain/drawing/Silhouette.ts';
import type { Point } from '../../../domain/script/SceneElements.ts';
import type { FaceSpot } from './animalLook.ts';

/** What every animal design has that its anchors come from: the body and head outlines and where the face goes. */
export type AnimalShape = Readonly<{ body: string; headPath: string; face: FaceSpot }>;

// How far below the point between the eyes the nose sits, in face units (where the four-legged rig draws it).
const NOSE_DROP = 36;
// How finely the outlines are sampled, in drawing units.
const SPACING = 2;

const highest = (points: readonly Point[]): Point => points.reduce((top, point) => (point.y < top.y ? point : top));

function anchorsOf(shape: AnimalShape): Readonly<Partial<Record<BodyAnchor, Point>>> {
  const { face } = shape;
  return {
    'nose': { x: face.x, y: face.y + NOSE_DROP * face.scale },
    'head-top': highest(Silhouette.parse(shape.headPath).points(SPACING)),
    'back': highest(Silhouette.parse(shape.body).points(SPACING)),
  };
}

function widthOf(path: string): number {
  const xs = Silhouette.parse(path).points(SPACING).map(({ x }) => x);
  return Math.max(...xs) - Math.min(...xs);
}

const BODIES = new Map<AnimalShape, RigBody>();

/**
 * An animal's body: the nose under the eyes, the top of the head and the top of the back (where it is petted), the same
 * in every pose; no arms. `width` is the body's, without the head and the tail.
 */
export function animalBody(shape: AnimalShape): RigBody {
  const known = BODIES.get(shape);
  if (known) return known;
  const anchors = anchorsOf(shape);
  const body: RigBody = { anchors: () => anchors, width: widthOf(shape.body) };
  BODIES.set(shape, body);
  return body;
}
