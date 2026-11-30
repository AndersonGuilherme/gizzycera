import { DomainError } from '../DomainError.ts';
import { Placement, type Spot } from '../scenario/Placement.ts';
import { NAMED_POSITIONS, type CharacterInScene } from '../script/Scene.ts';
import type { Point } from '../script/SceneElements.ts';
import { isPosition, type Attachment, type Place, type Target } from '../script/StageElements.ts';
import { ElementPlacement } from './ElementPlacement.ts';
import { extraIn, kindIn, notOnStage, omitted, propIn, withExtra, withProp } from './elementList.ts';
import type { ElementKind, StageOutcome, StageScene } from './elementList.ts';

/** Where an element ends: a place on the frame, or in someone's hand. */
export type Landing = Readonly<{ position: Place }> | Readonly<{ at: Attachment }>;
/** An element known to be on stage, with its kind. */
export type OnStage = Readonly<{ id: string; kind: ElementKind }>;

// A prop held by a prop held by …: deeper than this is a loop in the script, and the prop keeps its place.
const HOLD_DEPTH = 4;

export const groundShare = (stage: StageScene): number => Placement.groundOf(stage.aspect) / stage.aspect.height();

function unlessDomainError(error: unknown): undefined {
  if (!(error instanceof DomainError)) throw error;
  return undefined;
}

function placedTogether(stage: StageScene): Spot[] | undefined {
  try {
    return Placement.for(stage.scene.characters, stage.aspect, stage.scene.together);
  } catch (error) {
    return unlessDomainError(error);
  }
}

/** Every character's spot; a crowd (an error `check` already reports) places each one alone instead of throwing (F23). */
function spotsOf(stage: StageScene): Spot[] {
  const alone = (character: CharacterInScene): Spot[] => Placement.for([character], stage.aspect);
  return placedTogether(stage) ?? stage.scene.characters.flatMap(alone);
}

export const spotOf = (stage: StageScene, id: string): Spot | undefined => spotsOf(stage).find((spot) => spot.character === id);

function heldPlace(stage: StageScene, id: string, depth: number): Place | undefined {
  const prop = propIn(stage.scene, id);
  if (prop?.position !== undefined) return prop.position;
  if (prop?.at === undefined || depth >= HOLD_DEPTH) return undefined;
  return currentPlace(stage, prop.at.of, depth + 1);
}

/** Where the element stands now: its own place, a character's feet, or (held) the place of the one holding it. */
export function currentPlace(stage: StageScene, id: string, depth = 0): Place | undefined {
  const kind = kindIn(stage.scene, id);
  const spot = kind === 'character' ? spotOf(stage, id) : undefined;
  if (spot) return ElementPlacement.placeOf(spot, stage.aspect);
  if (kind === 'extra') return extraIn(stage.scene, id)?.position;
  return heldPlace(stage, id, depth);
}

/** A place as frame fractions. */
export const shareOf = (stage: StageScene, place: Place): Point =>
  typeof place === 'object' ? place : ElementPlacement.placeOf(ElementPlacement.pointOf(place, stage.aspect), stage.aspect);

/** Where a throw or a move toward `target` ends; `undefined` when the target is not on stage. */
export function landingOf(stage: StageScene, target: Target): Landing | undefined {
  if (typeof target === 'object' || isPosition(target)) return { position: target };
  if (kindIn(stage.scene, target) === 'character') return { at: { of: target } };
  const place = currentPlace(stage, target);
  return place === undefined ? undefined : { position: place };
}

const placeOfLanding = (stage: StageScene, landing: Landing): Place | undefined =>
  'position' in landing ? landing.position : currentPlace(stage, landing.at.of);

function characterPlace(stage: StageScene, place: Place): CharacterInScene['position'] {
  const named = (NAMED_POSITIONS as readonly string[]).includes(place as string);
  return named ? (place as CharacterInScene['position']) : shareOf(stage, place);
}

function placedCharacter(stage: StageScene, id: string, landing: Landing): StageOutcome {
  const place = placeOfLanding(stage, landing);
  if (place === undefined) return { scene: stage.scene };
  const position = characterPlace(stage, place);
  const characters = stage.scene.characters.map((character) => (character.character === id ? { ...character, position } : character));
  return { scene: { ...stage.scene, characters } };
}

function placedExtra(stage: StageScene, id: string, landing: Landing): StageOutcome {
  const position = placeOfLanding(stage, landing);
  if (position === undefined) return { scene: stage.scene };
  return { scene: withExtra(stage.scene, id, (extra) => ({ ...extra, position })) };
}

function placedProp(stage: StageScene, id: string, landing: Landing): StageOutcome {
  const dropped = 'at' in landing ? 'position' : 'at';
  return { scene: withProp(stage.scene, id, (prop) => ({ ...omitted(prop, dropped), ...landing })) };
}

const PLACERS: Readonly<Record<ElementKind, (stage: StageScene, id: string, landing: Landing) => StageOutcome>> = {
  character: placedCharacter,
  extra: placedExtra,
  prop: placedProp,
};

/** The element moved to `landing`. */
export const placed = (stage: StageScene, element: OnStage, landing: Landing): StageOutcome => PLACERS[element.kind](stage, element.id, landing);

/** The element moved toward `target`, or a problem when the target is not on stage. */
export function landedAt(stage: StageScene, element: OnStage, target: Target): StageOutcome {
  const landing = landingOf(stage, target);
  if (landing === undefined) return notOnStage(target as string);
  return placed(stage, element, landing);
}
