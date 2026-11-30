import type { Project } from '../../../domain/project/Project.ts';
import type { RigCatalog } from '../../ports/RigCatalog.ts';
import type { StagedChange } from './stageWalk.ts';

/** What a contact rule reads: the project, its rigs, a line's change and the stage it applies to. */
export type ContactFacts = Readonly<{ project: Project; rigs: RigCatalog }> & StagedChange;

/** The cast member with this id, if any. */
export const memberOf = (project: Project, id: string) => project.cast().each().find((each) => each.id().text() === id);

/** Whether a character on stage has no arms: a cast member with no rig (the narrator) or a rig body without arms. */
export function armless(facts: Pick<ContactFacts, 'project' | 'rigs' | 'stage'>, id: string): boolean {
  const found = memberOf(facts.project, id);
  if (found === undefined || facts.stage.kindOf(id) !== 'character') return false;
  const rig = found.rig();
  return rig === undefined || facts.rigs.body(rig, found.parameters())?.arms === undefined;
}

/** The one `who` holds hands with in a bond; none when it is not in it. */
export function partnerIn(bond: readonly [string, string], who: string): string | undefined {
  if (bond[0] === who) return bond[1];
  return bond[1] === who ? bond[0] : undefined;
}
