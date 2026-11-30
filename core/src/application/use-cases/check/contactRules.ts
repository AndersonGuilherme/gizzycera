import { ANIMAL_ANCHORS, BODY_ANCHORS } from '../../../domain/character/BodyAnchors.ts';
import type { Project } from '../../../domain/project/Project.ts';
import type { PairJson, StageChanges } from '../../../domain/script/StageElements.ts';
import { closeMatches } from '../../../domain/stage/closeMatches.ts';
import { holdsPair } from '../../../domain/stage/handHolds.ts';
import { freeHug } from '../../../domain/stage/linePairs.ts';
import type { StageState } from '../../../domain/stage/StageState.ts';
import type { RigCatalog } from '../../ports/RigCatalog.ts';
import type { Problem, ProjectRule } from './CheckRule.ts';
import { armless, memberOf, type ContactFacts } from './contactFacts.ts';
import { pairMessages } from './contactPairRules.ts';
import { stagedChanges, stageWalk, type StagedChange } from './stageWalk.ts';

type ChangeRule = (facts: ContactFacts) => string[];

/** The anchors a cast member's rig body has (none known: undefined). */
function bodyAnchors({ project, rigs }: ContactFacts, id: string): readonly string[] | undefined {
  const found = memberOf(project, id);
  const rig = found?.rig();
  const body = rig === undefined ? undefined : rigs.body(rig, found!.parameters());
  return body && Object.keys(body.anchors('neutral'));
}

const hintOf = (close: readonly string[]): string => (close.length === 0 ? '' : ` (talvez: ${close.join(', ')})`);

/** The anchors a touch's target has: an extra's are an animal's, a character's its rig body's (unknown: any). */
const anchorsOf = (facts: ContactFacts, target: string): readonly string[] =>
  (facts.stage.kindOf(target) === 'extra' ? ANIMAL_ANCHORS : (bodyAnchors(facts, target) ?? BODY_ANCHORS));

/** A touch's anchor the target does not have (an extra: an animal's), with the ones that look like it. */
function anchorMessages(facts: ContactFacts): string[] {
  const touch = facts.changes.touch;
  if (touch?.at === undefined) return [];
  const known = anchorsOf(facts, touch.target);
  if (known.includes(touch.at)) return [];
  return [`"${touch.at}" não está em cena nesta fala${hintOf(closeMatches(touch.at, known))}`];
}

/** The toucher: someone else, with arms. */
function touchMessages(facts: ContactFacts): string[] {
  const touch = facts.changes.touch;
  if (touch === undefined) return [];
  if (touch.by === touch.target) return [`o toque precisa de outro alvo: ${touch.by} não pode tocar em si`];
  return armless(facts, touch.by) ? [`${touch.by} não tem braços para tocar`] : [];
}

const RULES: readonly ChangeRule[] = [touchMessages, anchorMessages, pairMessages];

function lineProblems(base: Readonly<{ project: Project; rigs: RigCatalog }>, staged: Parameters<typeof stagedChanges>[0]): Problem[] {
  const messages = stagedChanges(staged).flatMap((change) => RULES.flatMap((rule) => rule({ ...base, ...change })));
  return [...new Set(messages)].map((message) => ({ line: staged.line.id(), message }));
}

/**
 * The errors of touches and pair interactions the stage state shows: a toucher without arms or touching itself, an anchor
 * the target does not have, a pair without arms on both or of one character, one character in two contacts of a line,
 * chained hands and a held partner left behind by a move it cannot copy.
 */
export function contactRule(rigs: RigCatalog): ProjectRule {
  return (project) => stageWalk(project).flatMap((staged) => lineProblems({ project, rigs }, staged));
}

/** The bonds a hug lets go of: those holding one of the pair with someone else. */
function releasedBy(stage: StageState, hug: PairJson | undefined): string[] {
  if (hug === undefined) return [];
  const loose = stage.bonds().filter((bond) => !holdsPair(bond, hug.between) && bond.some((id) => hug.between.includes(id)));
  return loose.map(([first, second]) => `o abraço solta as mãos de ${first} e ${second}`);
}

const emptyReaction = ({ touch }: StageChanges): string[] =>
  (touch?.reaction !== undefined && Object.keys(touch.reaction).length === 0 ? [`"reaction" vazio no toque de ${touch.by}: diga "expression" ou "body", ou tire`] : []);

const warningsOf = ({ changes, stage }: StagedChange): string[] => [...releasedBy(stage, freeHug(changes)), ...emptyReaction(changes)];

/** Warnings of a line's contacts: a hug that lets go of held hands, an empty reaction. */
export const contactWarningRule: ProjectRule = (project) => stageWalk(project).flatMap((staged) =>
  [...new Set(stagedChanges(staged).flatMap(warningsOf))].map((message) => ({ line: staged.line.id(), message })));
