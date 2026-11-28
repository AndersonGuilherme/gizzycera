import { currentRigId } from '../../../../domain/cast/formerRigIds.ts';
import type { CharacterState } from '../../../../domain/character/CharacterState.ts';
import type { Spot } from '../../../../domain/scenario/Placement.ts';
import { Stance } from '../../../../domain/scenario/Stance.ts';
import type { Point } from '../../../../domain/script/SceneElements.ts';
import type { CharacterAnchor } from '../../../../domain/script/StageElements.ts';
import type { Posture } from '../../../../domain/stage/Postures.ts';
import type { AnchorResolver, Pointing } from '../../../../domain/stage/StageView.ts';
import type { RigDefinition } from '../../../rigs/RigModel.ts';
import { rigRegistry } from '../../../rigs/rigRegistry.ts';
import type { CastMember } from '../../SceneRegistry.ts';

type Figure = Readonly<{ spot: Spot; rig: RigDefinition; posture: Posture }>;

// The palm of the facing hand in this pose, the top of the head (where a hat sits), and the point between the soles.
const ANCHORS: Readonly<Record<CharacterAnchor, (figure: Figure) => Point | undefined>> = {
  hand: ({ spot, rig, posture }) => {
    const hand = rig.hand?.(posture.pose);
    return hand === undefined ? undefined : Stance.of(rig.stance).pointFor(spot, hand);
  },
  head: ({ spot, rig }) => {
    const head = Stance.of(rig.stance).headBoxFor(spot);
    return { x: head.x + head.width / 2, y: head.y };
  },
  feet: ({ spot }) => ({ x: spot.x, y: spot.y }),
};

/** The rig a cast member draws with; none when it names no rig or one not registered. */
export function rigOf(member: CastMember | undefined): RigDefinition | undefined {
  const id = member?.rig === undefined ? undefined : currentRigId(member.rig);
  return rigRegistry.all().find((rig) => rig.id === id);
}

/**
 * Where each character's anchors are when it stands on its spot (the track's base spots: a held prop follows its
 * holder through the stage's shifts), in the posture the stage asks for (its pose, and the side a pointing character
 * turns to); nothing for a character not drawn.
 */
export function anchorsFor(spots: readonly Spot[], cast: readonly CastMember[]): AnchorResolver {
  const figures = new Map(spots.map((spot) => [spot.character, { spot, rig: rigOf(cast.find(({ id }) => id === spot.character)) }]));
  return (character, anchor, posture) => {
    const figure = figures.get(character);
    if (figure?.rig === undefined) return undefined;
    const spot = { ...figure.spot, side: posture.side ?? figure.spot.side };
    return ANCHORS[anchor]({ spot, rig: figure.rig, posture });
  };
}

/** A character as drawn while it points: in the point pose, turned to the side it points to. */
export function pointed(spot: Spot, state: CharacterState, pointing: readonly Pointing[]): Readonly<{ spot: Spot; state: CharacterState }> {
  const shown = pointing.find(({ character }) => character === spot.character);
  return shown === undefined ? { spot, state } : { spot: { ...spot, side: shown.side }, state: state.withPose('point') };
}
