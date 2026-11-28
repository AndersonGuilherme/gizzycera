import type { Rectangle } from '../../domain/layout/Box.ts';
import type { Point } from '../../domain/script/SceneElements.ts';
import type { RigDefinition, ValidatedParameters } from '../rigs/RigModel.ts';
import { stanceOf } from '../rigs/rigStance.ts';

/**
 * Where the character sheet looks on a rig's drawing (rig units): the face for the expressions, the mouth for the
 * visemes and the feet for the full-figure cards, and how much each zooms in on the person-sized drawing.
 */
export type SheetFrame = Readonly<{ face: Point; mouth: Point; feet: Point; zoom: number; figure: number }>;

// The people rigs: the head of the shared frame (centre 200, 165), the mouth below it, the soles at 590.
const PERSON: SheetFrame = { face: { x: 200, y: 165 }, mouth: { x: 200, y: 220 }, feet: { x: 200, y: 590 }, zoom: 1, figure: 1 };
const PERSON_HEAD = 256;

// An animal is much smaller than a person: the face cards zoom to its head, the figure cards to its whole body. The face
// is the bottom of the head box (long ears make the box tall), the mouth a little above its bottom.
function animalFrame(head: Rectangle, figure: number, middle: number): SheetFrame {
  const [bottom, side] = [head.y + head.height, Math.min(head.width, head.height)];
  const face = { x: head.x + head.width / 2, y: bottom - side / 2 };
  return { face, mouth: { x: face.x, y: bottom - side * 0.2 }, feet: { x: middle, y: 590 }, zoom: PERSON_HEAD / head.width, figure };
}

// The animal rigs: how much larger the full-figure cards draw them, and the x of the middle of their body.
const ANIMAL_FIGURES: Readonly<Record<string, Readonly<{ figure: number; middle: number }>>> = {
  quadruped: { figure: 1.4, middle: 210 },
  bird: { figure: 1.9, middle: 188 },
  swimmer: { figure: 2.2, middle: 196 },
};

/** The framing for this rig with these parameters (an animal's head is the one of its design). */
export function sheetFrameOf(rig: RigDefinition, parameters: ValidatedParameters): SheetFrame {
  const animal = ANIMAL_FIGURES[rig.id];
  const head = stanceOf(rig, parameters).head;
  return animal && head ? animalFrame(head, animal.figure, animal.middle) : PERSON;
}
