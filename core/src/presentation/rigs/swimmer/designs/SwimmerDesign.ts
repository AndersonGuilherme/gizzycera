import type { Rectangle } from '../../../../domain/layout/Box.ts';
import type { Point } from '../../../../domain/script/SceneElements.ts';
import type { FaceSpot } from '../../animals/animalLook.ts';

/**
 * One swimmer, drawn in the shared rig frame (its ground point at the feet, y 590, facing right, the face turned to the
 * viewer), each part one closed SVG outline (M, L, H, V, C, Q, Z: the chalk line traces it). It floats well above its
 * ground point: a swimmer has no feet. `headPath` is the round head at the front and `headBox` the head, what no text
 * may cover. `fins` are the fixed fins behind the body (on the back and the belly); `fin` is the side fin, drawn from its
 * root at (0, 0) with its tip pointing back, and `finMarks` patches on it in the same units. `marks` are accent patches
 * over the body, the head and the tail. `center` is where the whole body tilts around.
 */
export type SwimmerDesign = Readonly<{
  body: string;
  headPath: string;
  tail: string;
  fins: readonly string[];
  fin: string;
  finMarks: readonly string[];
  marks: readonly string[];
  colors: Readonly<{ coat: string; accent: string; eyeColor: string }>;
  face: FaceSpot;
  joints: Readonly<{ shoulder: Point; tailBase: Point; center: Point }>;
  headBox: Rectangle;
}>;
