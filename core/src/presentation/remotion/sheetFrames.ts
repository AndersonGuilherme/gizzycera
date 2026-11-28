import type { Point } from '../../domain/script/SceneElements.ts';
import type { FaceSpot } from '../rigs/animals/animalLook.ts';
import { birdLookOf } from '../rigs/bird/parameters.ts';
import { insectLookOf } from '../rigs/insect/parameters.ts';
import { quadrupedLookOf } from '../rigs/quadruped/parameters.ts';
import type { RigDefinition, ValidatedParameters } from '../rigs/RigModel.ts';
import { swimmerLookOf } from '../rigs/swimmer/parameters.ts';

/**
 * Where the character sheet looks on a rig's drawing (rig units): the face for the expressions, the mouth for the
 * visemes and the feet for the full-figure cards, and how much each zooms in on the person-sized drawing.
 */
export type SheetFrame = Readonly<{ face: Point; mouth: Point; feet: Point; zoom: number; figure: number }>;

// The people rigs: the head of the shared frame (centre 200, 165), the mouth below it, the soles at 590.
const PERSON: SheetFrame = { face: { x: 200, y: 165 }, mouth: { x: 200, y: 220 }, feet: { x: 200, y: 590 }, zoom: 1, figure: 1 };
const PERSON_HEAD = 256;
// An animal face's width in its own face units (head radius 100, with a little room around it), and how far below the
// eyes its mouth is.
const FACE = { width: 220, mouth: 56 } as const;

// An animal is much smaller than a person: the face cards zoom to its face (between its eyes; its head box also holds
// long ears and the room its head moves in), the figure cards to its whole body.
function animalFrame(spot: FaceSpot, figure: number, middle: number): SheetFrame {
  const face = { x: spot.x, y: spot.y };
  return { face, mouth: { x: face.x, y: face.y + FACE.mouth * spot.scale }, feet: { x: middle, y: 590 }, zoom: PERSON_HEAD / (FACE.width * spot.scale), figure };
}

type AnimalFigure = Readonly<{ figure: number; middle: number; face: (parameters: ValidatedParameters) => FaceSpot }>;

// The animal rigs: how much larger the full-figure cards draw them, the x of the middle of their body and their face.
const ANIMAL_FIGURES: Readonly<Record<string, AnimalFigure>> = {
  quadruped: { figure: 1.4, middle: 210, face: (parameters) => quadrupedLookOf(parameters).design.face },
  bird: { figure: 1.9, middle: 188, face: (parameters) => birdLookOf(parameters).design.face },
  swimmer: { figure: 2.2, middle: 196, face: (parameters) => swimmerLookOf(parameters).design.face },
  insect: { figure: 2.6, middle: 200, face: (parameters) => insectLookOf(parameters).design.face },
};

/** The framing for this rig with these parameters (an animal's face is the one of its design). */
export function sheetFrameOf(rig: RigDefinition, parameters: ValidatedParameters): SheetFrame {
  const animal = ANIMAL_FIGURES[rig.id];
  return animal ? animalFrame(animal.face(parameters), animal.figure, animal.middle) : PERSON;
}
