import { currentRigId } from '../../../../domain/cast/formerRigIds.ts';
import type { BodyAnchor, RigBody } from '../../../../domain/character/BodyAnchors.ts';
import type { CharacterState } from '../../../../domain/character/CharacterState.ts';
import { bodyPoint, reachedHand } from '../../../../domain/character/ReachedHand.ts';
import type { Spot } from '../../../../domain/scenario/Placement.ts';
import { Stance } from '../../../../domain/scenario/Stance.ts';
import type { Point } from '../../../../domain/script/SceneElements.ts';
import { CHARACTER_ANCHORS, type CharacterAnchor } from '../../../../domain/script/StageElements.ts';
import type { Posture } from '../../../../domain/stage/Postures.ts';
import type { BodyAnchorResolver, Pointing } from '../../../../domain/stage/StageView.ts';
import type { RigDefinition } from '../../../rigs/RigModel.ts';
import { rigRegistry } from '../../../rigs/rigRegistry.ts';
import { stanceOf } from '../../../rigs/rigStance.ts';
import type { CastMember } from '../../SceneRegistry.ts';

type Figure = Readonly<{ spot: Spot; rig: RigDefinition; stance: Stance; body?: RigBody; posture: Posture }>;

// The facing hand: the pose's, or the one the posture's overrides reach.
function facingHand({ spot, rig, stance, body, posture }: Figure): Point | undefined {
  if (body === undefined || (posture.arms ?? []).length === 0) return rig.hand?.(posture.pose);
  return reachedHand(body, posture, { arm: 'right', frame: stance.frameFor(spot) });
}

// The palm of the facing hand in this pose, the top of the head (where a hat sits), and the point between the soles.
const ANCHORS: Readonly<Record<CharacterAnchor, (figure: Figure) => Point | undefined>> = {
  hand: (figure) => {
    const hand = facingHand(figure);
    return hand === undefined ? undefined : figure.stance.pointFor(figure.spot, hand);
  },
  head: ({ spot, stance }) => {
    const head = stance.headBoxFor(spot);
    return { x: head.x + head.width / 2, y: head.y };
  },
  feet: ({ spot }) => ({ x: spot.x, y: spot.y }),
};

// A point of the rig's body (in the posture's overrides), in video px; none for a rig without a body.
function bodyAnchor(figure: Figure, anchor: BodyAnchor): Point | undefined {
  const { spot, stance, body, posture } = figure;
  const point = body && bodyPoint(body, posture, { anchor, frame: stance.frameFor(spot) });
  return point && stance.pointFor(spot, point);
}

const isCharacterAnchor = (anchor: string): anchor is CharacterAnchor => (CHARACTER_ANCHORS as readonly string[]).includes(anchor);

/** The rig a cast member draws with; none when it names no rig or one not registered. */
export function rigOf(member: CastMember | undefined): RigDefinition | undefined {
  const id = member?.rig === undefined ? undefined : currentRigId(member.rig);
  return rigRegistry.all().find((rig) => rig.id === id);
}

// A character's rig and its stance with the character's parameters (an animal's own head); none without a rig.
function figureOf(spot: Spot, member: CastMember | undefined): Omit<Figure, 'posture'> | undefined {
  const rig = rigOf(member);
  const parameters = member?.parameters ?? {};
  return rig && { spot, rig, stance: Stance.of(stanceOf(rig, parameters)), body: rig.bodyFor?.(parameters) };
}

/**
 * Where each character's anchors are when it stands on its spot (the track's base spots: a held prop follows its
 * holder through the stage's shifts), in the posture the stage asks for (its pose, and the side a pointing character
 * turns to, the arms the stage overrides); the body anchors are its rig body's. Nothing for a character not drawn.
 */
export function anchorsFor(spots: readonly Spot[], cast: readonly CastMember[]): BodyAnchorResolver {
  const figures = new Map(spots.map((spot) => [spot.character, figureOf(spot, cast.find(({ id }) => id === spot.character))]));
  return (character, anchor, posture) => {
    const figure = figures.get(character);
    if (figure === undefined) return undefined;
    const spot = { ...figure.spot, side: posture.side ?? figure.spot.side };
    const placed = { ...figure, spot, posture };
    return isCharacterAnchor(anchor) ? ANCHORS[anchor](placed) : bodyAnchor(placed, anchor);
  };
}

/** A character as drawn while it points: in the point pose, turned to the side it points to. */
export function pointed(spot: Spot, state: CharacterState, pointing: readonly Pointing[]): Readonly<{ spot: Spot; state: CharacterState }> {
  const shown = pointing.find(({ character }) => character === spot.character);
  return shown === undefined ? { spot, state } : { spot: { ...spot, side: shown.side }, state: state.withPose('point') };
}
