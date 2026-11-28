import { DomainError } from '../DomainError.ts';
import { ELEMENT_MOTION_LIMITS } from '../safety/ElementMotion.ts';
import { MovePath } from './MovePath.ts';
import { MoveTiming } from './MoveTiming.ts';
import type { PlannedMove } from './StageView.ts';
import { cutAt, FPS, pointNow, runsAt, shiftFrom, type Flight, type MoveSpec, type Replay } from './stageFlight.ts';
import { momentOf, type Scope } from './stageLayout.ts';

// Shorter than this (frame widths) is no move at all: its speed would be infinite (or NaN).
const SHORTEST = 1e-6;
// An aimed flight too fast for its cap is stretched by this, at most this many times.
const STRETCH = 1.25;
const TRIES = 12;
const { travelPerSecond, throwPeakPerSecond, gentleShare } = ELEMENT_MOTION_LIMITS;

function unlessDomainError(error: unknown): undefined {
  if (!(error instanceof DomainError)) throw error;
  return undefined;
}

/** The path, or `undefined` when the engine refuses it (F8: an arc or a bounce with no target). */
function pathOf(spec: MoveSpec, replay: Replay): MovePath | undefined {
  if (spec.from === undefined) return undefined;
  try {
    return MovePath.of({ kind: spec.path, from: spec.from, to: spec.to, points: spec.points, aspect: replay.context.aspect });
  } catch (error) {
    return unlessDomainError(error);
  }
}

/** The move along the spec's path at a safe speed, starting at `start`; none when the path is refused or has no length. */
export function planned(spec: MoveSpec, start: number, replay: Replay): PlannedMove | undefined {
  const path = pathOf(spec, replay);
  const distance = path?.length() ?? 0;
  if (path === undefined || !(distance > SHORTEST)) return undefined;
  const travel = { distance, easing: spec.easing, kind: spec.kind, mode: replay.context.motion };
  const frames = Math.max(1, Math.ceil(MoveTiming.secondsFor(travel, spec.asked) * FPS - SHORTEST));
  const asked = spec.asked === undefined ? {} : { asked: spec.asked };
  return { who: spec.who, start, frames, ...asked, minimum: MoveTiming.minimumSeconds(travel), kind: spec.kind, easing: spec.easing, distance, path };
}

/** The §7 cap of the flight, in px per frame. */
function capOf(flight: Flight, replay: Replay): number {
  const share = replay.context.motion === 'gentle' ? gentleShare : 1;
  const perSecond = (flight.move.kind === 'throw' ? throwPeakPerSecond : travelPerSecond) * share;
  return (perSecond * replay.context.aspect.width()) / FPS;
}

/** The longest step between two frames of an aimed flight, with the holder walking as the flights say. */
function longestStep(flight: Flight, scope: Omit<Scope, 'frame'>): number {
  const { start, frames } = flight.move;
  const points = Array.from({ length: frames + 1 }, (_empty, index) => {
    const frame = start + index;
    return pointNow(flight, frame, momentOf({ ...scope, frame }).where.shiftOf);
  });
  return Math.max(0, ...points.slice(1).map((point, index) => Math.hypot(point.x - points[index]!.x, point.y - points[index]!.y)));
}

const stretched = (flight: Flight): Flight => ({ ...flight, move: { ...flight.move, frames: Math.ceil(flight.move.frames * STRETCH) } });

/** An aimed flight slowed until the hand it chases never makes it outrun its cap. */
export function fitted(flight: Flight, scope: Omit<Scope, 'frame'>): Flight {
  const cap = capOf(flight, scope.replay) + SHORTEST;
  let current = flight;
  for (let tries = 0; tries < TRIES && longestStep(current, scope) > cap; tries += 1) current = stretched(current);
  return current;
}

/**
 * The flights after `holder` starts walking at `frame`: each one aiming at its hand is re-planned from where it is
 * drawn now toward where the hand is now, and fitted to the walk.
 */
export function reaimed(scope: Scope, holder: string): Flight[] {
  const shiftOf = momentOf(scope).where.shiftOf;
  const chasing = scope.flights.filter((flight) => flight.aim?.holder === holder && runsAt(flight, scope.frame));
  return chasing.reduce<Flight[]>((flights, old) => {
    const walked = shiftFrom(old.aim!.shift, shiftOf(holder));
    const end = old.move.path.end();
    const [from, to] = [pointNow(old, scope.frame, shiftOf), { x: end.x + walked.x, y: end.y + walked.y }];
    // A straight (points) leg is redrawn from here, or the prop would restart where the old leg began.
    const spec = { ...old.spec, from, to, ...(old.spec.path === 'points' && { points: [from, to] }) };
    const move = planned(spec, scope.frame, scope.replay);
    if (move === undefined) return flights;
    const again = fitted({ ...old, move, spec, aim: { holder, shift: shiftOf(holder) } }, scope);
    return [...cutAt(flights, old.move.who, scope.frame), again];
  }, [...scope.flights]);
}
