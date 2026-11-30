import type { Spot } from '../../../../domain/scenario/Placement.ts';
import { Stance } from '../../../../domain/scenario/Stance.ts';
import { figureBodyOf, type FigureBody } from '../../../../domain/stage/contactReach.ts';
import type { AnimalFacts } from '../../../../domain/stage/ElementFacts.ts';
import type { Posture } from '../../../../domain/stage/Postures.ts';
import type { RigDefinition, ValidatedParameters } from '../../../rigs/RigModel.ts';
import { rigRegistry } from '../../../rigs/rigRegistry.ts';
import { stanceOf } from '../../../rigs/rigStance.ts';
import type { CastMember } from '../../SceneRegistry.ts';
import { rigOf } from './stageAnchors.ts';

type Drawn = Readonly<{ rig: RigDefinition; parameters: ValidatedParameters }>;
type Drawing = Parameters<typeof figureBodyOf>[0];

// How the rig draws a body with these parameters (its body, stance and float); none for a rig without a body.
function drawingOf(drawn: Drawn): Drawing | undefined {
  const body = drawn.rig.bodyFor?.(drawn.parameters);
  if (body === undefined) return undefined;
  const lift = drawn.rig.floatFor?.(drawn.parameters) ?? 0;
  return { rig: drawn.rig.id, body, stance: Stance.of(stanceOf(drawn.rig, drawn.parameters)), lift };
}

// The rig's body drawn on a spot, in px; none for a rig without a body.
function bodyOn(drawn: Drawn, spot: Spot, posture: Posture): FigureBody | undefined {
  const drawing = drawingOf(drawn);
  return drawing && figureBodyOf(drawing, spot, posture);
}

/**
 * Each character's body on its base spot (the track's), in the posture asked: what another character's hand reaches.
 * Each character's drawing is worked out once (the stage asks for its body many times a frame).
 */
export function bodiesFor(spots: readonly Spot[], cast: readonly CastMember[]): (character: string, posture: Posture) => FigureBody | undefined {
  const drawings = new Map(spots.map(({ character }) => {
    const member = cast.find(({ id }) => id === character);
    const rig = rigOf(member);
    return [character, rig && drawingOf({ rig, parameters: member?.parameters ?? {} })];
  }));
  return (character, posture) => {
    const [spot, drawing] = [spots.find((item) => item.character === character), drawings.get(character)];
    return spot && drawing && figureBodyOf(drawing, spot, posture);
  };
}

/** An animal's body on the spot it is drawn on, standing as it stands (neutral). */
export function animalBodyOf(animal: AnimalFacts, spot: Spot): FigureBody | undefined {
  const rig = rigRegistry.all().find(({ id }) => id === animal.rig);
  return rig && bodyOn({ rig, parameters: animal.parameters }, spot, { pose: 'neutral' });
}
