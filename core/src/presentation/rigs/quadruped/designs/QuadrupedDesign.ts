import type { Rectangle } from '../../../../domain/layout/Box.ts';
import type { Point } from '../../../../domain/script/SceneElements.ts';
import type { FaceSpot } from '../../animals/animalLook.ts';

/**
 * One four-legged animal, drawn in the shared rig frame (feet at y 590, facing right), each part one closed SVG outline
 * (M, L, H, V, C, Q, Z: the chalk line traces it). `headPath` is the head drawing and `headBox` the head with its ears,
 * what no text may cover; each leg is drawn hanging from its joint at (0, 0) down to the sole; `marks` are accent
 * patches over the body, head and ears; `muzzle` (a lighter patch the mouth sits on) and `whiskers` (open strokes) are
 * optional. `innerEars` draws the inside of each ear (an empty one for none: a flopped ear shows its back); without it the
 * inside is the ear's own outline, smaller. `colors.ear` is that inside (the nose's colour, lighter, when left out) and
 * `noseSize` how much bigger than a cat's the nose is. `travel` is how it goes along a path.
 */
export type QuadrupedDesign = Readonly<{
  body: string;
  headPath: string;
  ears: readonly string[];
  tail: string;
  legs: Readonly<{ front: string; back: string }>;
  marks: readonly string[];
  muzzle?: string;
  whiskers?: readonly string[];
  innerEars?: readonly string[];
  colors: Readonly<{ coat: string; accent: string; eyeColor: string; nose: string; ear?: string }>;
  noseSize?: number;
  face: FaceSpot;
  joints: Readonly<{ shoulder: Point; hip: Point; tailBase: Point; neck: Point }>;
  headBox: Rectangle;
  travel: 'walk' | 'hop';
}>;
