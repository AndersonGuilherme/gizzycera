import type { Project } from '../../../domain/project/Project.ts';
import { craftContext, type BuiltTimeline, type CraftContext, type CraftFinding } from './craftContext.ts';
import { ellipsisCheck, linePauseCheck, longLinesCheck, sentenceLengthCheck } from './pacingChecks.ts';
import { heldShotsCheck, partSecondsCheck } from './timeChecks.ts';
import { speakerIntroducedCheck, translationCheck } from './viewerChecks.ts';

export type { BuiltTimeline, CraftCheck, CraftFinding, CraftStatus } from './craftContext.ts';
export { CRAFT_CHECKS, projectKind } from './craftContext.ts';

/** `built`: the timeline `gizzy build` wrote, for the measures that need the shots. */
export type CraftOptions = Readonly<{ built?: BuiltTimeline }>;

type Check = (context: CraftContext) => CraftFinding | undefined;

const CHECKS: readonly Check[] = [sentenceLengthCheck, longLinesCheck, ellipsisCheck, linePauseCheck, speakerIntroducedCheck, translationCheck, partSecondsCheck, heldShotsCheck];

/**
 * The `auto` items of the knowledge base's checklist, measured on a project: one finding per measure that applies to
 * its kind. Nothing here is part of `gizzy check`, whose output stays as it is.
 */
export function craftAudit(project: Project, options: CraftOptions = {}): CraftFinding[] {
  const context = craftContext(project, options.built);
  return CHECKS.flatMap((check) => check(context) ?? []);
}
