import type { CharacterState } from '../../../../domain/character/CharacterState.ts';
import type { Spot } from '../../../../domain/scenario/Placement.ts';
import type { StageView } from '../../../../domain/stage/StageView.ts';
import type { RigDefinition } from '../../../rigs/RigModel.ts';
import type { CastMember } from '../../SceneRegistry.ts';
import { pointed, rigOf } from './stageAnchors.ts';

/**
 * A character as this frame draws it: on its base spot or where the stage moved it, pointing or not, walking or not,
 * with its cast member and rig (looked up once; none when it has no rig to draw).
 */
export type DrawnFigure = Readonly<{ spot: Spot; state: CharacterState; moving: boolean; member?: CastMember; rig?: RigDefinition }>;
/** A CSS transform (and its origin, in px) that moves what a character holds with its body. */
export type BodyFollow = Readonly<{ transform: string; transformOrigin: string }>;
/** What a held prop takes from its holder: the body's motion, the side it faces and its height (px; absent: an animal). */
export type Holder = Readonly<{ follow?: BodyFollow; side: -1 | 1; height?: number }>;

/** Each character's state in this frame and the cast. */
export type Cast = Readonly<{ stateOf: (id: string) => CharacterState; cast: readonly CastMember[] }>;

/** The characters of the base spots with the stage's shifts (feet) and pointing (pose and side) applied. */
export function drawnFigures(spots: readonly Spot[], view: StageView, { stateOf, cast }: Cast): DrawnFigure[] {
  return spots.map((base) => {
    const { spot, state } = pointed(base, stateOf(base.character), view.pointing);
    const shift = view.shifts.find(({ character }) => character === base.character);
    const feet = shift === undefined ? {} : { x: shift.feet.x, y: shift.feet.y };
    const member = cast.find(({ id }) => id === base.character);
    return { spot: { ...spot, ...feet }, state, moving: shift?.moving ?? false, member, rig: rigOf(member) };
  });
}

/**
 * The rig turns its body around the feet and lifts it (breathing, a lean of the pose, speech): the same transform, in
 * px, keeps a held prop on the palm while the body moves. The rig's hand point is the body at rest.
 */
export function bodyFollow(figure: DrawnFigure): BodyFollow | undefined {
  if (figure.rig === undefined) return undefined;
  const { y, rotation, scale } = figure.state.bodyOffset();
  const { spot } = figure;
  const unit = spot.height / figure.rig.stance.viewBox.height;
  return { transform: `translate(0px, ${y * unit}px) rotate(${rotation * spot.side}deg) scale(${scale})`, transformOrigin: `${spot.x}px ${spot.y}px` };
}

/** Who may hold a prop, by id: each drawn character (body, side, height) and each animal (side). */
export function holdersOf(figures: readonly DrawnFigure[], view: StageView): ReadonlyMap<string, Holder> {
  const characters = figures.flatMap((figure) => {
    const follow = bodyFollow(figure);
    return follow === undefined ? [] : [[figure.spot.character, { follow, side: figure.spot.side, height: figure.spot.height }] as const];
  });
  const animals = view.extras.map((extra) => [extra.id, { side: extra.spot.side }] as const);
  return new Map<string, Holder>([...animals, ...characters]);
}
