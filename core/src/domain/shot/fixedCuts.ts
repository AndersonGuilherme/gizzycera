import { contactsOf, cutInto } from './contactSpans.ts';
import type { CutPoint } from './CutPoints.ts';
import type { ShotInput, ShotRun } from './ShotInput.ts';
import type { Cut } from './shotContext.ts';

/** The run, its safe points, the shortest shot allowed (frames) and `extra` cuts asked besides the script's (cuts into contacts). */
export type Spacing = Readonly<{ run: ShotRun; points: readonly CutPoint[]; min: number; extra?: readonly Cut[] }>;

/** The index of the first point at or after the frame. */
export const firstAt = (points: readonly CutPoint[], frame: number): number => {
  let [low, high] = [0, points.length];
  while (low < high) {
    const middle = (low + high) >> 1;
    [low, high] = points[middle].frame < frame ? [middle + 1, high] : [low, middle];
  }
  return low;
};

/** The latest point at or before the frame. */
export const latestAt = (points: readonly CutPoint[], frame: number): CutPoint | undefined => points[firstAt(points, frame + 1) - 1];

const inRun = (run: ShotRun, frame: number): boolean => run.from <= frame && frame < run.to;

/** A cut moved to the first safe point at or after `frame`; none when no safe point follows within the run. */
const movedTo = (spacing: Spacing, cut: Cut, frame: number): Cut[] => {
  const point = spacing.points[firstAt(spacing.points, frame)];
  return point && inRun(spacing.run, point.frame) ? [{ ...cut, frame: point.frame }] : [];
};

/** A cut later than `min` before the run end comes back to the latest safe point before it (dropped if that is the opening). */
const withinRun = (spacing: Spacing, cut: Cut): Cut[] => {
  const limit = spacing.run.to - spacing.min;
  if (cut.frame <= limit) return [cut];
  const point = latestAt(spacing.points, limit);
  return point && point.frame > spacing.run.from ? [{ ...cut, frame: point.frame }] : [];
};

/**
 * Keeps fixed cuts `min` apart: the scene opening always stands and delays a cut too close after it;
 * otherwise the later cut replaces the earlier one, unless only the earlier one was named.
 */
const spaced = (spacing: Spacing, kept: Cut[], cut: Cut): Cut[] => {
  const previous = kept.at(-1);
  if (!previous || cut.frame - previous.frame >= spacing.min) return [...kept, cut];
  if (previous.frame === spacing.run.from) return [...kept, ...movedTo(spacing, cut, previous.frame + spacing.min).flatMap((moved) => withinRun(spacing, moved))];
  if (previous.named && !cut.named) return kept;
  return [...kept.slice(0, -1), cut];
};

/** Unique by frame (the later cut of a tie wins), in frame order. */
const byFrame = (cuts: readonly Cut[]): Cut[] => [...new Map(cuts.map((cut) => [cut.frame, cut])).values()].sort((left, right) => left.frame - right.frame);

/** A named shot on the first safe point at or after its frame (one past the run end comes back later); dropped when none follows. */
const namedCuts = (spacing: Spacing, input: ShotInput): Cut[] =>
  input.lines
    .filter((line) => inRun(spacing.run, line.start))
    .flatMap((line) => line.named)
    .map((shot) => ({ point: spacing.points[firstAt(spacing.points, shot.frame)], request: shot.request }))
    .filter((named) => named.point !== undefined)
    .map((named) => ({ frame: Math.min(named.point.frame, spacing.run.to), request: named.request, named: true }));

/** A contact runs at the frame (or starts within `CONTACT_LEAD` after it). */
const duringContact = (input: ShotInput, frame: number): boolean => contactsOf(input.focuses).some((focus) => cutInto(focus, frame));

/**
 * A named shot lasts to its line's end: a cut comes back at the next line start (a line start is a safe point). Without
 * a pace it is a wide; with one it asks nothing, so the choice rules pick its shot and the automatic plan resumes; with
 * one, no such cut lands while a contact runs (the plan resumes after it).
 */
const releases = (spacing: Spacing, input: ShotInput, paced: boolean): Cut[] =>
  input.lines
    .filter((line) => line.named.length > 0 && inRun(spacing.run, line.start))
    .map((line) => input.lines.find((next) => next.start >= line.end)?.start ?? spacing.run.to)
    .filter((frame) => inRun(spacing.run, frame) && !(paced && duringContact(input, frame)))
    .map((frame): Cut => (paced ? { frame, named: false } : { frame, request: { type: 'wide' }, named: false }));

/**
 * The fixed cuts of a run: the opening, the named shots (each on the first safe point at or after its frame), the cuts
 * at the next line start that end them, and the `extra` cuts. Never two closer than `min`, nor a cut within `min` of the run end.
 */
export function fixedCutsOf(spacing: Spacing, input: ShotInput, paced: boolean): Cut[] {
  const opening: Cut = { frame: spacing.run.from, named: false };
  const later = [...releases(spacing, input, paced), ...(spacing.extra ?? []), ...namedCuts(spacing, input)];
  const [first, ...rest] = byFrame([opening, ...later]);
  const clamped = byFrame(rest.flatMap((cut) => withinRun(spacing, cut)));
  return clamped.reduce<Cut[]>((kept, cut) => spaced(spacing, kept, cut), [first]);
}
