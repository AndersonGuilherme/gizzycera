import { DomainError } from '../DomainError.ts';
import { Placement, type Spot } from '../scenario/Placement.ts';
import { NAMED_POSITIONS, type CharacterInScene } from '../script/Scene.ts';
import type { Point } from '../script/SceneElements.ts';
import { isPosition, type Attachment, type MoveJson, type PathKind, type Place, type StageChanges, type Target } from '../script/StageElements.ts';
import { ElementPlacement } from './ElementPlacement.ts';
import { extraIn, kindIn, notOnStage, omitted, propIn, withExtra, withProp, withoutElement } from './elementList.ts';
import type { ElementKind, StageOutcome, StageScene, StageStep } from './elementList.ts';

/** Where an element ends: a place on the frame, or in someone's hand. */
export type Landing = Readonly<{ position: Place }> | Readonly<{ at: Attachment }>;

// A prop held by a prop held by …: deeper than this is a loop in the script, and the prop keeps its place.
const HOLD_DEPTH = 4;

export const groundShare = (stage: StageScene): number => Placement.groundOf(stage.aspect) / stage.aspect.height();

function unlessDomainError(error: unknown): undefined {
  if (!(error instanceof DomainError)) throw error;
  return undefined;
}

function placedTogether(stage: StageScene): Spot[] | undefined {
  try {
    return Placement.for(stage.scene.characters, stage.aspect);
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

const shareOf = (stage: StageScene, place: Place): Point =>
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

/** The element `id` (on stage) moved to `landing`. */
export const placed = (stage: StageScene, id: string, landing: Landing): StageOutcome => PLACERS[kindIn(stage.scene, id)!](stage, id, landing);

/** The element `id` moved toward `target`, or a problem when the target is not on stage. */
export function landedAt(stage: StageScene, id: string, target: Target): StageOutcome {
  const landing = landingOf(stage, target);
  if (landing === undefined) return notOnStage(target as string);
  return placed(stage, id, landing);
}

/** A move with no end of its own: a prop lets go of its holder where it is; others keep their place. */
function stays(stage: StageScene, id: string): StageOutcome {
  const place = kindIn(stage.scene, id) === 'prop' ? currentPlace(stage, id) : undefined;
  return place === undefined ? { scene: stage.scene } : placed(stage, id, { position: place });
}

type MoveEnd = (stage: StageScene, move: MoveJson) => StageOutcome;

const leaves: MoveEnd = (stage, move) => ({ scene: withoutElement(stage.scene, move.who) });
const towardTarget: MoveEnd = (stage, move) => (move.to === undefined ? stays(stage, move.who) : landedAt(stage, move.who, move.to));

const falls: MoveEnd = (stage, move) => {
  const start = currentPlace(stage, move.who);
  if (start === undefined) return stays(stage, move.who);
  return placed(stage, move.who, { position: { x: shareOf(stage, start).x, y: groundShare(stage) } });
};

const alongPoints: MoveEnd = (stage, move) => {
  const last = move.points?.at(-1);
  return last === undefined ? stays(stage, move.who) : placed(stage, move.who, { position: last });
};

const MOVE_ENDS: Readonly<Record<PathKind, MoveEnd>> = {
  'enter-left': towardTarget,
  'enter-right': towardTarget,
  'exit-left': leaves,
  'exit-right': leaves,
  'fly-across': leaves,
  arc: towardTarget,
  bounce: towardTarget,
  fall: falls,
  points: alongPoints,
};

function moveEnd(stage: StageScene, move: MoveJson): StageOutcome {
  if (kindIn(stage.scene, move.who) === undefined) return notOnStage(move.who);
  return MOVE_ENDS[move.path](stage, move);
}

/** One step per move of the line, in order: each move's end becomes the state. */
export const moveSteps = (changes: StageChanges): StageStep[] => (changes.moves ?? []).map((move) => (stage: StageScene) => moveEnd(stage, move));
