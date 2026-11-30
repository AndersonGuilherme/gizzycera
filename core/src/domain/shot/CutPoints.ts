import type { SegmentJson } from '../timeline/VideoProps.ts';

/** A frame where a hard cut is safe: a line start or a word boundary, never inside a word. */
export type CutPoint = Readonly<{ frame: number; lineStart: boolean; gap: number }>;

const lastEnd = (segment: SegmentJson): number => segment.words.at(-1)?.end ?? 0;

const lineStartOf = (segment: SegmentJson, previous: SegmentJson | undefined): CutPoint => ({
  frame: segment.start,
  lineStart: true,
  gap: previous ? Math.max(0, segment.start - (previous.start + lastEnd(previous))) : 0,
});

const boundariesOf = (segment: SegmentJson): CutPoint[] =>
  segment.words.slice(0, -1).map((word, index) => {
    const gap = segment.words[index + 1].start - word.end;
    return { frame: segment.start + word.end + Math.floor(Math.max(0, gap) / 2), lineStart: false, gap };
  });

const keepFirstLineStart = (byFrame: Map<number, CutPoint>, point: CutPoint): void => {
  if (!byFrame.get(point.frame)?.lineStart) byFrame.set(point.frame, point);
};

/** Every safe cut of the timeline, sorted and unique by frame (a line start wins a tie). */
export function cutPointsOf(segments: readonly SegmentJson[]): CutPoint[] {
  const all = segments.flatMap((segment, index) => [lineStartOf(segment, segments[index - 1]), ...boundariesOf(segment)]);
  const byFrame = new Map<number, CutPoint>();
  all.forEach((point) => keepFirstLineStart(byFrame, point));
  return [...byFrame.values()].sort((left, right) => left.frame - right.frame);
}

/** True iff no word of any segment strictly contains the frame. */
export function isSafeCut(segments: readonly SegmentJson[], frame: number): boolean {
  return !segments.some((segment) => segment.words.some((word) => word.start < frame - segment.start && frame - segment.start < word.end));
}
