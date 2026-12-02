/** The phase before and the one after (absent at either end). */
export type Neighbours<Stage> = Readonly<{ previous?: Stage; next?: Stage }>;

/** The phases around `stage` in the project's order. */
export function phaseNeighbours<Stage extends string>(stages: readonly Stage[], stage: Stage): Neighbours<Stage> {
  const at = stages.indexOf(stage);
  const [previous, next] = [stages[at - 1], stages[at + 1]];
  return { ...(at > 0 && previous ? { previous } : {}), ...(next ? { next } : {}) };
}

// Phase 1 is the idea (the new-project screen): the stages of an open project start at 2.
const FIRST_STAGE_NUMBER = 2;

/** The number the tabs show for a stage (the script is phase 2). */
export const phaseNumberOf = <Stage extends string>(stages: readonly Stage[], stage: Stage): number => stages.indexOf(stage) + FIRST_STAGE_NUMBER;
