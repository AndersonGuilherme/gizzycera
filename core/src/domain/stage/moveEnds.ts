import type { MoveJson, PathKind, StageChanges } from '../script/StageElements.ts';
import { kindIn, notOnStage, withoutElement } from './elementList.ts';
import type { StageOutcome, StageScene, StageStep } from './elementList.ts';
import { heldOnStage, partnerMoves } from './handHolds.ts';
import { currentPlace, groundShare, landedAt, placed, shareOf, type OnStage } from './stagePlaces.ts';

/** A move with no end of its own: a prop lets go of its holder where it is; others keep their place. */
function stays(stage: StageScene, element: OnStage): StageOutcome {
  const place = element.kind === 'prop' ? currentPlace(stage, element.id) : undefined;
  return place === undefined ? { scene: stage.scene } : placed(stage, element, { position: place });
}

type MoveEnd = (stage: StageScene, move: MoveJson, element: OnStage) => StageOutcome;

/** Off the frame, with whatever the element holds. */
const leaves: MoveEnd = (stage, move) => ({ scene: withoutElement(stage.scene, move.who) });
const towardTarget: MoveEnd = (stage, move, element) => (move.to === undefined ? stays(stage, element) : landedAt(stage, element, move.to));

// A character on a named position already stands on the ground (and in 9:16 a point would lose the place behind).
const grounded = (stage: StageScene, element: OnStage): boolean =>
  element.kind === 'character' && stage.scene.characters.some((character) => character.character === element.id && typeof character.position === 'string');

const falls: MoveEnd = (stage, _move, element) => {
  const start = grounded(stage, element) ? undefined : currentPlace(stage, element.id);
  if (start === undefined) return stays(stage, element);
  return placed(stage, element, { position: { x: shareOf(stage, start).x, y: groundShare(stage) } });
};

const alongPoints: MoveEnd = (stage, move, element) => {
  const last = move.points?.at(-1);
  return last === undefined ? stays(stage, element) : placed(stage, element, { position: last });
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
  const kind = kindIn(stage.scene, move.who);
  if (kind === undefined) return notOnStage(move.who);
  return MOVE_ENDS[move.path](stage, move, { id: move.who, kind });
}

/** A move's end, then the ends of the copies it adds for the ones holding hands with its mover (side by side); one who left lets go. */
function partneredEnd(stage: StageScene, move: MoveJson, moves: readonly MoveJson[]): StageOutcome {
  const all = [move, ...partnerMoves(move, { moves, bonds: stage.bonds ?? [], stage })];
  const outcome = all.reduce<StageOutcome>((now, one) => ('problem' in now ? now : moveEnd({ ...stage, scene: now.scene }, one)), { scene: stage.scene });
  return 'problem' in outcome || stage.bonds === undefined ? outcome : { ...outcome, bonds: heldOnStage(stage, outcome.scene) };
}

/** One step per move of the line, in order: each move's end (and its partners' when hands are held) becomes the state. */
export const moveSteps = (changes: StageChanges): StageStep[] =>
  (changes.moves ?? []).map((move) => (stage: StageScene) => partneredEnd(stage, move, changes.moves ?? []));
