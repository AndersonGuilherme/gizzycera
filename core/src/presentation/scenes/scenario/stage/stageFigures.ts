import type { CharacterState } from '../../../../domain/character/CharacterState.ts';
import type { Spot } from '../../../../domain/scenario/Placement.ts';
import type { StageView } from '../../../../domain/stage/StageView.ts';
import type { CastMember } from '../../SceneRegistry.ts';
import { pointed, rigOf } from './stageAnchors.ts';

/** A character as this frame draws it: on its base spot or where the stage moved it, pointing or not, walking or not. */
export type DrawnFigure = Readonly<{ spot: Spot; state: CharacterState; moving: boolean }>;
/** A CSS transform (and its origin, in px) that moves what a character holds with its body. */
export type BodyFollow = Readonly<{ transform: string; transformOrigin: string }>;

/** The characters of the base spots with the stage's shifts (feet) and pointing (pose and side) applied. */
export function drawnFigures(spots: readonly Spot[], view: StageView, stateOf: (id: string) => CharacterState): DrawnFigure[] {
  return spots.map((base) => {
    const { spot, state } = pointed(base, stateOf(base.character), view.pointing);
    const shift = view.shifts.find(({ character }) => character === base.character);
    const feet = shift === undefined ? {} : { x: shift.feet.x, y: shift.feet.y };
    return { spot: { ...spot, ...feet }, state, moving: shift?.moving ?? false };
  });
}

/**
 * The rig turns its body around the feet and lifts it (breathing, a lean of the pose, speech): the same transform, in
 * px, keeps a held prop on the palm while the body moves. The rig's hand point is the body at rest.
 */
export function bodyFollow(figure: DrawnFigure, member: CastMember | undefined): BodyFollow | undefined {
  const rig = rigOf(member);
  if (rig === undefined) return undefined;
  const { y, rotation, scale } = figure.state.bodyOffset();
  const { spot } = figure;
  const unit = spot.height / rig.stance.viewBox.height;
  return { transform: `translate(0px, ${y * unit}px) rotate(${rotation * spot.side}deg) scale(${scale})`, transformOrigin: `${spot.x}px ${spot.y}px` };
}

/** How each holder's body moves what it holds, by character id. */
export function bodyFollows(figures: readonly DrawnFigure[], cast: readonly CastMember[]): ReadonlyMap<string, BodyFollow> {
  return new Map(figures.flatMap((figure) => {
    const follow = bodyFollow(figure, cast.find(({ id }) => id === figure.spot.character));
    return follow === undefined ? [] : [[figure.spot.character, follow] as const];
  }));
}
