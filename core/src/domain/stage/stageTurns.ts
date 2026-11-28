import type { Point } from '../script/SceneElements.ts';
import type { PostureTurn } from './Postures.ts';
import type { StageState } from './StageState.ts';
import { reaimed, type HandTurn } from './flightPlans.ts';
import { stageOf, type Aim, type Flight, type Replay } from './stageFlight.ts';
import type { EventPlan } from './stageMoves.ts';
import type { Ramps } from './stageRamps.ts';

/** The run replayed up to a step: the state on stage and every flight so far. */
export type Replayed = Readonly<{ state: StageState; flights: readonly Flight[] }>;

const NO_RAMPS: Ramps = { wind: [], lights: [], open: [], lit: [] };
const STILL: Point = { x: 0, y: 0 };

/**
 * A character's posture changes at a frame (a pose from its line or a beat, a pointing starting or ending): the stage
 * stays as it is, and whatever flies to its hand is re-aimed from where it is drawn toward the hand in the new posture,
 * under the caps. A prop already in the hand simply moves with it, as the rig's hand does.
 */
export function turnPlan(turn: PostureTurn, before: Replayed, replay: Replay): EventPlan {
  const { frame, character } = turn;
  const handAt = (aim: Aim, at: number) => replay.context.anchorOf(character, aim.anchor, replay.postures.at(character, at));
  const moved: HandTurn = (aim) => {
    const [was, now] = [handAt(aim, frame - 1), handAt(aim, frame)];
    return was === undefined || now === undefined ? STILL : { x: now.x - was.x, y: now.y - was.y };
  };
  const scope = { flights: before.flights, stage: stageOf(before.state, replay), frame, replay, ramps: NO_RAMPS };
  return { frame, after: before.state, flights: reaimed(scope, character, moved) };
}
