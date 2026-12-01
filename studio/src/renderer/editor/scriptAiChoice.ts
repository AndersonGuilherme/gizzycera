// What the Script tab's "Gerar com IA" dialog asks, before anything is sent: pure, so it is tested under Node.
import type { ScriptJson } from '../../shared/script.ts';
import { EPISODE_KINDS, REVISION_KINDS, REVISION_LIMITS, type RevisionFields, type RevisionKind } from '../../shared/scriptAi.ts';

/** The person's choice in the dialog: every kind's field is kept while they switch kinds. */
export type AiChoice = Readonly<{ kind: RevisionKind; count: number; lineIds: readonly string[]; instruction: string; suggestions: string }>;
export type ChoiceProblem = 'scriptAi.pickLines' | 'scriptAi.tooManyLines' | 'scriptAi.noLines' | 'scriptAi.countRange' | 'scriptAi.instructionLong' | 'scriptAi.suggestionsLong';
export type AppliedKey = `scriptAi.applied.${RevisionKind}`;

const DEFAULT_COUNT = 3;
const LINE_KINDS: readonly RevisionKind[] = ['rewrite', 'stage'];

/** "Continuar" with the line selected in the editor already chosen; an empty script is written from the idea. */
export function choiceOf(script: ScriptJson, selected: number | null): AiChoice {
  const line = selected === null ? undefined : script.lines[selected];
  return { kind: script.lines.length > 0 ? 'continue' : 'whole', count: DEFAULT_COUNT, lineIds: line ? [line.id] : [], instruction: '', suggestions: '' };
}

/** The "line to show" another stage names to open the AI dialog on the next part (the episode panel's button). */
export const NEXT_PART_FOCUS = 'ai:part';
/** The kind the dialog opens on when the Script stage is reached with that focus. */
export const openingOf = (focus: string | undefined): RevisionKind | undefined => (focus === NEXT_PART_FOCUS ? 'part' : undefined);

/** The kinds the dialog offers: the next part and the blocks only in a project with an episode. */
export const kindsOffered = (episode: boolean): readonly RevisionKind[] => REVISION_KINDS.filter((kind) => episode || !EPISODE_KINDS.includes(kind));

/** The suggestions as they are sent (trimmed): what the limit counts. */
export const suggestionsLength = (choice: AiChoice): number => choice.suggestions.trim().length;

export const withKind = (choice: AiChoice, kind: RevisionKind): AiChoice => ({ ...choice, kind });

/** The line is chosen, or no longer chosen. */
export function withLine(choice: AiChoice, id: string): AiChoice {
  const lineIds = choice.lineIds.includes(id) ? choice.lineIds.filter((known) => known !== id) : [...choice.lineIds, id];
  return { ...choice, lineIds };
}

// The chosen lines that are still in the script, in its order.
const chosenIn = (choice: AiChoice, script: ScriptJson) => script.lines.map(({ id }) => id).filter((id) => choice.lineIds.includes(id));

const pasted = (choice: AiChoice) => (choice.suggestions.trim() ? { suggestions: choice.suggestions.trim() } : {});
const chosenLines = (choice: AiChoice, script: ScriptJson) => ({ lineIds: chosenIn(choice, script) });
// What each kind sends beside its kind and the instruction (the suggestions only with a part, in their own field).
const KIND_FIELDS: Readonly<Record<RevisionKind, (choice: AiChoice, script: ScriptJson) => Omit<RevisionFields, 'kind'>>> = {
  whole: () => ({}),
  continue: (choice) => ({ count: choice.count }),
  rewrite: chosenLines,
  stage: chosenLines,
  part: pasted,
  blocks: () => ({}),
};

/** The revision sent to the main process: only what the kind needs. */
export function revisionOf(choice: AiChoice, script: ScriptJson): RevisionFields {
  const instruction = choice.instruction.trim();
  return { kind: choice.kind, ...KIND_FIELDS[choice.kind](choice, script), ...(instruction ? { instruction } : {}) };
}

// A rewrite or a staging needs at least one chosen line, and at most as many as the AI is sent at once.
function linesProblem(choice: AiChoice, script: ScriptJson): ChoiceProblem | null {
  if (!LINE_KINDS.includes(choice.kind)) return null;
  const chosen = chosenIn(choice, script).length;
  if (chosen === 0) return 'scriptAi.pickLines';
  return chosen > REVISION_LIMITS.lines ? 'scriptAi.tooManyLines' : null;
}

function countProblem(choice: AiChoice): ChoiceProblem | null {
  const { min, max } = REVISION_LIMITS.count;
  const inRange = Number.isInteger(choice.count) && choice.count >= min && choice.count <= max;
  return choice.kind === 'continue' && !inRange ? 'scriptAi.countRange' : null;
}

// The person's texts: the request, and the pasted suggestions of a part (counted as sent, trimmed).
function textProblem(choice: AiChoice): ChoiceProblem | null {
  if (choice.instruction.length > REVISION_LIMITS.instruction) return 'scriptAi.instructionLong';
  const long = choice.kind === 'part' && suggestionsLength(choice) > REVISION_LIMITS.suggestions;
  return long ? 'scriptAi.suggestionsLong' : null;
}

/** Why the AI cannot be asked yet (the button stays off and the reason is shown), or null. */
export function choiceProblem(choice: AiChoice, script: ScriptJson): ChoiceProblem | null {
  const text = textProblem(choice);
  if (text) return text;
  if (choice.kind !== 'whole' && script.lines.length === 0) return 'scriptAi.noLines';
  return linesProblem(choice, script) ?? countProblem(choice);
}

const changedLines = (before: ScriptJson, after: ScriptJson) =>
  after.lines.filter((line) => JSON.stringify(before.lines.find(({ id }) => id === line.id)) !== JSON.stringify(line)).length;

type Counted = (before: ScriptJson, after: ScriptJson) => number;
const addedLines: Counted = (before, after) => after.lines.length - before.lines.length;
// What the line after landing counts, by kind: every line, the new ones, or the changed ones.
const APPLIED_COUNTS: Readonly<Record<RevisionKind, Counted>> = {
  whole: (_before, after) => after.lines.length,
  continue: addedLines,
  rewrite: changedLines,
  stage: changedLines,
  part: addedLines,
  blocks: changedLines,
};

/** The line said after the AI's script lands (how many lines it added, changed or wrote). */
export function appliedSummary(kind: RevisionKind, before: ScriptJson, after: ScriptJson): Readonly<{ key: AppliedKey; count: number }> {
  return { key: `scriptAi.applied.${kind}`, count: APPLIED_COUNTS[kind](before, after) };
}
