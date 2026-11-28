import { currentRigId } from '../../../../domain/cast/formerRigIds.ts';
import type { CharacterState } from '../../../../domain/character/CharacterState.ts';
import type { Spot } from '../../../../domain/scenario/Placement.ts';
import { Stance } from '../../../../domain/scenario/Stance.ts';
import type { Point } from '../../../../domain/script/SceneElements.ts';
import type { CharacterAnchor } from '../../../../domain/script/StageElements.ts';
import type { AnchorResolver, Pointing } from '../../../../domain/stage/StageView.ts';
import type { RigDefinition } from '../../../rigs/RigModel.ts';
import { rigRegistry } from '../../../rigs/rigRegistry.ts';
import type { CastMember } from '../../SceneRegistry.ts';

type Figure = Readonly<{ spot: Spot; rig: RigDefinition; state: CharacterState }>;

// The palm of the facing hand in this pose, the top of the head (where a hat sits), and the point between the soles.
const ANCHORS: Readonly<Record<CharacterAnchor, (figure: Figure) => Point | undefined>> = {
  hand: ({ spot, rig, state }) => {
    const hand = rig.hand?.(state.pose());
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
 * holder through the stage's shifts), in the pose `stateOf` gives it; nothing for a character not drawn.
 */
export function anchorsFor(spots: readonly Spot[], cast: readonly CastMember[], stateOf: (id: string) => CharacterState): AnchorResolver {
  return (character, anchor) => {
    const spot = spots.find((item) => item.character === character);
    const rig = rigOf(cast.find(({ id }) => id === character));
    if (spot === undefined || rig === undefined) return undefined;
    return ANCHORS[anchor]({ spot, rig, state: stateOf(character) });
  };
}

/** A character as drawn while it points: in the point pose, turned to the side it points to. */
export function pointed(spot: Spot, state: CharacterState, pointing: readonly Pointing[]): Readonly<{ spot: Spot; state: CharacterState }> {
  const shown = pointing.find(({ character }) => character === spot.character);
  return shown === undefined ? { spot, state } : { spot: { ...spot, side: shown.side }, state: state.withPose('point') };
}
