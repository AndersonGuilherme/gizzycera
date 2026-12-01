import type { InsertChange, InsertJson } from '../script/Insert.ts';
import type { SegmentJson } from '../timeline/VideoProps.ts';

/** The insert on screen: the one in force, the timeline frame it was set at and the one it replaced in the same line, if any. */
export type InsertOnScreen = Readonly<{ insert: InsertJson; since: number; before?: InsertJson }>;

type Change = Readonly<{ frame: number; insert: InsertChange }>;
type Timed = Pick<SegmentJson, 'start' | 'totalDuration' | 'beats' | 'insert'>;

// The line's own insert at its start (none: nothing), then each beat that sets or clears one, in timeline frames.
function changesOf(segment: Timed): Change[] {
  const beats = segment.beats.filter(({ changes }) => changes.insert !== undefined);
  const own: Change = { frame: segment.start, insert: segment.insert ?? null };
  return [own, ...beats.map(({ frame, changes }) => ({ frame: segment.start + frame, insert: changes.insert as InsertChange }))];
}

// The segment on screen at a timeline frame: the last one that has started, while it lasts.
function segmentAt(segments: readonly Timed[], frame: number): Timed | undefined {
  const started = segments.filter((segment) => segment.start <= frame).at(-1);
  return started && frame < started.start + started.totalDuration ? started : undefined;
}

/**
 * The full-frame insert at a timeline frame: an insert covers its line (the hold and the pause after it included) from
 * its start, or from the beat that brings it, until a beat takes it away or the line ends; `undefined` when none.
 */
export function insertAt(segments: readonly Timed[], frame: number): InsertOnScreen | undefined {
  const segment = segmentAt(segments, frame);
  if (segment === undefined) return undefined;
  const reached = changesOf(segment).filter((change) => change.frame <= frame);
  const [now, previous] = [reached.at(-1)!, reached.at(-2)];
  if (now.insert === null) return undefined;
  return { insert: now.insert, since: now.frame, ...(previous?.insert ? { before: previous.insert } : {}) };
}

/** Whether a line keeps its insert to its end: it has one from its start and no beat takes it away (its stage is hidden all along). */
export const hiddenAllAlong = (line: Readonly<{ insert(): InsertJson | undefined; beats(): readonly Readonly<Record<string, unknown>>[] }>): boolean =>
  line.insert() !== undefined && line.beats().every((beat) => beat.insert !== null);
