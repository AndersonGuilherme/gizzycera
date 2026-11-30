import type { CutContext, PlannedShot, ShotFocus, ShotInput, ShotLine, ShotRun } from './ShotInput.ts';
import type { ShotRequest } from './ShotType.ts';

/** A cut frame of a run; `request` is the shot asked there (`named` when the script asked for it). */
export type Cut = Readonly<{ frame: number; request?: ShotRequest; named: boolean }>;

/** The planner's running state: the shots so far and the prop focuses already inserted. */
export type PlanState = Readonly<{ input: ShotInput; shots: PlannedShot[]; inserted: Set<ShotFocus> }>;

/** Where a cut stands: its run, its frame, the end of its shot and the shot before it in the run. */
export type CutPlace = Readonly<{ run: ShotRun; cut: Cut; to: number; previous?: PlannedShot }>;

/** The index of the last line started at or before the frame (-1 when none). */
const lastLineAt = (lines: readonly ShotLine[], frame: number): number => {
  let [low, high] = [0, lines.length];
  while (low < high) {
    const middle = (low + high) >> 1;
    [low, high] = lines[middle].start <= frame ? [middle + 1, high] : [low, middle];
  }
  return low - 1;
};

/** The last distinct speakers, most recent first, that are on stage in the line at `index`. */
const speakersOf = (lines: readonly ShotLine[], index: number): string[] => {
  const stage = lines[index]?.onStage ?? [];
  const found: string[] = [];
  for (let at = index; at >= 0 && found.length < 2; at -= 1) found.push(...[lines[at].speaker].filter((who) => stage.includes(who) && !found.includes(who)));
  return found;
};

const overlapping = (focuses: readonly ShotFocus[], from: number, to: number): ShotFocus[] =>
  focuses.filter((focus) => focus.from < to && from < focus.to);

/** Everything the choice rules read about a cut. */
export function cutContextOf(plan: PlanState, place: CutPlace): CutContext {
  const { run, cut, to } = place;
  const index = lastLineAt(plan.input.lines, cut.frame);
  const current = plan.input.lines[index];
  return {
    from: cut.frame,
    to,
    sceneKey: run.sceneKey,
    opening: cut.frame === run.from,
    request: cut.request,
    named: cut.named,
    line: current && cut.frame < current.end ? current : undefined,
    next: plan.input.lines[index + 1],
    speakers: speakersOf(plan.input.lines, index),
    focuses: overlapping(plan.input.focuses, cut.frame, to),
    previous: place.previous,
    history: plan.shots,
    inserted: plan.inserted,
  };
}
