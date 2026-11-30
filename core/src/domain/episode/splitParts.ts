import type { LineRange } from './episodeTypes.ts';

/** A line the parts may be cut from: its id, whether it declares a `scene`, and about how long it takes. */
export type PartCandidate = Readonly<{ id: string; opensScene: boolean; seconds: number }>;
/** Seconds a part should last. */
export type PartTarget = Readonly<{ min: number; max: number }>;

// A rest shorter than this is no part of its own: it joins the previous one.
const SHORTEST_REST = 30;

const total = (lines: readonly PartCandidate[]) => lines.reduce((sum, line) => sum + line.seconds, 0);

// The seconds before each line, counted from the first.
const secondsBefore = (lines: readonly PartCandidate[]) => lines.map((_line, index) => total(lines.slice(0, index)));

/**
 * Where the part that starts at `lines[0]` ends (the index of the next part's first line), or `undefined` when it takes
 * them all: before the last scene opening that keeps it within the target, else before the first one past it.
 */
function cutOf(lines: readonly PartCandidate[], target: PartTarget): number | undefined {
  if (total(lines) <= target.max) return undefined;
  const before = secondsBefore(lines);
  const openings = lines.flatMap((line, index) => (index > 0 && line.opensScene ? [index] : []));
  const within = openings.filter((index) => before[index]! >= target.min && before[index]! <= target.max);
  return within.at(-1) ?? openings.find((index) => before[index]! > target.max);
}

function groupsOf(lines: readonly PartCandidate[], target: PartTarget): PartCandidate[][] {
  const cut = cutOf(lines, target);
  if (cut === undefined) return [[...lines]];
  return [lines.slice(0, cut), ...groupsOf(lines.slice(cut), target)];
}

function joinedShortRest(groups: PartCandidate[][]): PartCandidate[][] {
  const rest = groups.at(-1);
  if (groups.length < 2 || rest === undefined || total(rest) >= SHORTEST_REST) return groups;
  return [...groups.slice(0, -2), [...groups.at(-2)!, ...rest]];
}

/**
 * The lines cut into parts of about `target` seconds, each starting on a line that opens a scene (so a part never needs
 * the stage state of lines it drops). The lines before the first scene opening stay outside every part.
 */
export function splitParts(lines: readonly PartCandidate[], target: PartTarget = { min: 60, max: 90 }): LineRange[] {
  const start = lines.findIndex((line) => line.opensScene);
  if (start < 0) return [];
  return joinedShortRest(groupsOf(lines.slice(start), target)).map((group) => ({ from: group[0]!.id, to: group.at(-1)!.id }));
}
