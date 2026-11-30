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

/** The shot in effect when the contact starts, when no cut (planned or added) lands in the contact and it does not frame the pair. */
function starvingShot(planned: PlannedRun, focus: ShotFocus): PlannedShot | undefined {
  if (!(planned.run.from <= focus.from && focus.from < planned.run.to)) return undefined;
  const frames = [...planned.shots.map(({ from }) => from), ...planned.extra.map(({ frame }) => frame)];
  if (frames.some((frame) => cutInto(focus, frame))) return undefined;
  const shot = planned.shots.filter(({ from }) => from <= focus.from).at(-1);
  return shot && !framesPair(shot, focus) ? shot : undefined;
}

/** The cut into a starved contact: the first safe point at or after its start and `min` after the shot in effect, inside it and `min` before the run end. */
function cutFor(planned: PlannedRun, focus: ShotFocus): Cut | undefined {
  const shot = starvingShot(planned, focus);
  if (shot === undefined) return undefined;
  const point = planned.points[firstAt(planned.points, Math.max(focus.from, shot.from + planned.min))];
  const fits = point !== undefined && point.frame < focus.to && point.frame <= planned.run.to - planned.min;
  return fits ? { frame: point.frame, named: false } : undefined;
}

/**
 * A contact that no shot frames (it starts too soon after a cut on a shot without its pair, and outlasts every later
 * cut) gets one cut into it, cut on the action; the rules then choose the two of its pair there. `undefined` when none is starved.
 */
export function intoContact(planned: PlannedRun): Cut | undefined {
  return planned.contacts.map((focus) => cutFor(planned, focus)).find((cut) => cut !== undefined);
}
