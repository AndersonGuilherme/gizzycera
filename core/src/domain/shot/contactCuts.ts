import type { CutPoint } from './CutPoints.ts';
import { firstAt } from './fixedCuts.ts';
import type { PlannedShot, ShotFocus, ShotRun } from './ShotInput.ts';
import type { Cut } from './shotContext.ts';

/** No automatic cut lands this many frames before a contact, nor inside it. */
export const CONTACT_LEAD = 6;

/** A run as planned so far: its shots, its contacts, its safe points, the shortest shot (frames) and the cuts already added. */
export type PlannedRun = Readonly<{
  run: ShotRun; shots: readonly PlannedShot[]; contacts: readonly ShotFocus[]; points: readonly CutPoint[]; min: number; extra: readonly Cut[];
}>;

const cutInto = (focus: ShotFocus, frame: number): boolean => focus.from - CONTACT_LEAD < frame && frame < focus.to;

/** A wide frames everyone; any other shot frames the pair only when it has both. */
const framesPair = (shot: PlannedShot, focus: ShotFocus): boolean => shot.type === 'wide' || focus.who.every((who) => shot.who.includes(who));

/** The shot in effect when the contact starts, when it does not frame the pair and no cut was added into the contact yet. */
function starvingShot(planned: PlannedRun, focus: ShotFocus): PlannedShot | undefined {
  if (!(planned.run.from <= focus.from && focus.from < planned.run.to)) return undefined;
  if (planned.extra.some(({ frame }) => cutInto(focus, frame))) return undefined;
  const shot = planned.shots.filter(({ from }) => from <= focus.from).at(-1);
  return shot && !framesPair(shot, focus) ? shot : undefined;
}

/** Where the shot after `shot` starts (the run end after the last). */
const nextCut = (planned: PlannedRun, shot: PlannedShot): number => planned.shots.find(({ from }) => from > shot.from)?.from ?? planned.run.to;

/**
 * The cut into a starved contact: the first safe point at or after its start and `min` after the shot in effect, inside
 * the contact, `min` before the run end and `min` before the next cut (else that cut already comes soon enough).
 */
function cutFor(planned: PlannedRun, focus: ShotFocus): Cut | undefined {
  const shot = starvingShot(planned, focus);
  if (shot === undefined) return undefined;
  const point = planned.points[firstAt(planned.points, Math.max(focus.from, shot.from + planned.min))];
  const before = Math.min(focus.to - 1, planned.run.to - planned.min, nextCut(planned, shot) - planned.min);
  return point !== undefined && point.frame <= before ? { frame: point.frame, named: false } : undefined;
}

/**
 * A contact the shot in effect does not frame (it starts too soon after a cut on a shot without its pair, and the next
 * cut is more than `min` away) gets one cut into it, cut on the action; the rules then choose the two of its pair there.
 * `undefined` when none is starved.
 */
export function intoContact(planned: PlannedRun): Cut | undefined {
  return planned.contacts.map((focus) => cutFor(planned, focus)).find((cut) => cut !== undefined);
}
