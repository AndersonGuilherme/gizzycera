import { Silhouette } from '../../domain/drawing/Silhouette.ts';
import type { Point } from '../../domain/script/SceneElements.ts';
import type { FaceSpot } from '../rigs/animals/animalLook.ts';
import { birdLookOf } from '../rigs/bird/parameters.ts';
import { headPoints } from '../rigs/insect/insectReach.ts';
import { insectLookOf } from '../rigs/insect/parameters.ts';
import { quadrupedLookOf } from '../rigs/quadruped/parameters.ts';
import type { RigDefinition, ValidatedParameters } from '../rigs/RigModel.ts';
import { swimmerLookOf } from '../rigs/swimmer/parameters.ts';

/**
 * Where the character sheet looks on a rig's drawing (rig units): the face for the expressions, the mouth for the
 * visemes and the feet for the full-figure cards, and how much the face cards (`zoom`), the viseme cards (`mouthZoom`)
 * and the figure cards (`figure`) zoom in on the person-sized drawing.
 */
export type SheetFrame = Readonly<{ face: Point; mouth: Point; feet: Point; zoom: number; mouthZoom: number; figure: number }>;

/** A clipped card of the sheet: its size (px), how tall it draws the rig at zoom 1, and where its focus point goes (shares). */
export type CardShape = Readonly<{ width: number; height: number; base: number; focus: Point }>;
// Twelve face cards fill the sheet's width in one row.
export const FACE_CARD: CardShape = { width: 144, height: 176, base: 300, focus: { x: 0.5, y: 0.56 } };
export const MOUTH_CARD: CardShape = { width: 170, height: 124, base: 400, focus: { x: 0.5, y: 0.5 } };

// The people rigs: the head of the shared frame (centre 200, 165), the mouth below it, the soles at 590.
const PERSON: SheetFrame = { face: { x: 200, y: 165 }, mouth: { x: 200, y: 220 }, feet: { x: 200, y: 590 }, zoom: 1, mouthZoom: 1, figure: 1 };
const PERSON_HEAD = 256;
const VIEW_HEIGHT = 630;
// An animal face's width in its own face units (head radius 100, with a little room around it), how far below the eyes
// its mouth is, and the room (px) kept between a head and the card's edges (the chalk line included).
const FACE = { width: 220, mouth: 56 } as const;
const PADDING = 8;

type Bounds = Readonly<{ left: number; top: number; right: number; bottom: number }>;
const boundsOf = (points: readonly Point[]): Bounds => points.reduce((sofar, { x, y }) => ({
  left: Math.min(sofar.left, x), top: Math.min(sofar.top, y), right: Math.max(sofar.right, x), bottom: Math.max(sofar.bottom, y),
}), { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity });

const pxPerUnit = (card: CardShape, zoom: number) => (card.base * zoom) / VIEW_HEIGHT;

// The face cards show the whole head (ears, crest, antennae), centred, as close as the face's own size allows.
function faceCard(head: Bounds, closest: number): Readonly<{ face: Point; zoom: number }> {
  const [width, height] = [head.right - head.left, head.bottom - head.top];
  const fit = Math.min((FACE_CARD.width - 2 * PADDING) / width, (FACE_CARD.height - 2 * PADDING) / height) / pxPerUnit(FACE_CARD, 1);
  const zoom = Math.min(closest, fit);
  const lower = (FACE_CARD.focus.y - 0.5) * FACE_CARD.height / pxPerUnit(FACE_CARD, zoom);
  return { face: { x: (head.left + head.right) / 2, y: (head.top + head.bottom) / 2 + lower }, zoom };
}

// The viseme cards are close-ups of the mouth: they hold the head's whole width (a floppy ear), tall ears may leave the top.
function mouthCard(head: Bounds, spot: FaceSpot, closest: number): Readonly<{ mouth: Point; mouthZoom: number }> {
  const fit = (MOUTH_CARD.width - 2 * PADDING) / (head.right - head.left) / pxPerUnit(MOUTH_CARD, 1);
  return { mouth: { x: (head.left + head.right) / 2, y: spot.y + FACE.mouth * spot.scale }, mouthZoom: Math.min(closest, fit) };
}

// An animal is much smaller than a person: the face and viseme cards zoom to its head, the figure cards to its whole body.
function animalFrame(spot: FaceSpot, head: Bounds, { figure, middle }: AnimalFigure): SheetFrame {
  const closest = PERSON_HEAD / (FACE.width * spot.scale);
  return { ...faceCard(head, closest), ...mouthCard(head, spot, closest), feet: { x: middle, y: 590 }, figure };
}

type Head = Readonly<{ spot: FaceSpot; points: readonly Point[] }>;
type AnimalFigure = Readonly<{ figure: number; middle: number; head: (parameters: ValidatedParameters) => Head }>;

const drawn = (paths: readonly string[]) => paths.flatMap((path) => Silhouette.parse(path).points(4));
const RESTING = { wingOpen: 1, wingLift: 0, bodyY: 0, tilt: 0, antennae: 0 };

// The animal rigs: how much larger the full-figure cards draw them, the x of the middle of their body, and their head
// at rest (its face, and its drawing with the ears, the crest or the antennae).
const ANIMAL_FIGURES: Readonly<Record<string, AnimalFigure>> = {
  quadruped: { figure: 1.4, middle: 210, head: (parameters) => {
    const { design } = quadrupedLookOf(parameters);
    return { spot: design.face, points: drawn([design.headPath, ...design.ears]) };
  } },
  bird: { figure: 1.9, middle: 188, head: (parameters) => {
    const { design } = birdLookOf(parameters);
    return { spot: design.face, points: drawn([design.headPath, ...design.crest]) };
  } },
  swimmer: { figure: 2.2, middle: 196, head: (parameters) => {
    const { design } = swimmerLookOf(parameters);
    return { spot: design.face, points: drawn([design.headPath]) };
  } },
  insect: { figure: 2.6, middle: 200, head: (parameters) => {
    const { design } = insectLookOf(parameters);
    return { spot: design.face, points: headPoints(design, RESTING) };
  } },
};

/** The framing for this rig with these parameters (an animal's head is the one of its design). */
export function sheetFrameOf(rig: RigDefinition, parameters: ValidatedParameters): SheetFrame {
  const animal = ANIMAL_FIGURES[rig.id];
  if (!animal) return PERSON;
  const { spot, points } = animal.head(parameters);
  return animalFrame(spot, boundsOf(points), animal);
}
