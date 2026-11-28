import type { Rectangle } from '../../../../domain/layout/Box.ts';
import type { Point } from '../../../../domain/script/SceneElements.ts';
import type { FaceSpot } from '../../animals/animalLook.ts';

/**
 * One bird, drawn in the shared rig frame (feet at y 590, facing right, the head turned to the viewer), each part one
 * closed SVG outline (M, L, H, V, C, Q, Z: the chalk line traces it). `headPath` is the head drawing, `crest` its
 * feathers on top, and `headBox` the head with its crest, what no text may cover. `wing` is drawn from the shoulder at
 * (0, 0), folded along the body with its tip pointing back; `wingMarks` are patches on it in the same units. `leg` is an
 * open stroke from the hip at (0, 0) down to the toes. `marks` are accent patches over the body, the head and the tail.
 * The beak shows the viseme mouth (`beak` is its colour, `legs` the legs'). `travel` is how it goes along a path.
 */
export type BirdDesign = Readonly<{
  body: string;
  headPath: string;
  crest: readonly string[];
  tail: string;
  wing: string;
  wingMarks: readonly string[];
  leg: string;
  marks: readonly string[];
  colors: Readonly<{ coat: string; accent: string; eyeColor: string; beak: string; legs: string }>;
  face: FaceSpot;
  joints: Readonly<{ shoulder: Point; hips: readonly [Point, Point]; tailBase: Point; neck: Point }>;
  headBox: Rectangle;
  travel: 'fly' | 'hop';
}>;
