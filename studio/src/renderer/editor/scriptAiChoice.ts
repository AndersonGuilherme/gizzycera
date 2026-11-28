// What the Script tab's "Gerar com IA" dialog asks, before anything is sent: pure, so it is tested under Node.
import type { ScriptJson } from '../../shared/script.ts';
import { REVISION_LIMITS, type RevisionFields, type RevisionKind } from '../../shared/scriptAi.ts';

/** The person's choice in the dialog: every kind's field is kept while they switch kinds. */
export type AiChoice = Readonly<{ kind: RevisionKind; count: number; lineIds: readonly string[]; instruction: string }>;
export type ChoiceProblem = 'scriptAi.pickLines' | 'scriptAi.tooManyLines' | 'scriptAi.noLines' | 'scriptAi.countRange' | 'scriptAi.instructionLong';
export type AppliedKey = `scriptAi.applied.${RevisionKind}`;

const DEFAULT_COUNT = 3;
const LINE_KINDS: readonly RevisionKind[] = ['rewrite', 'stage'];

/** "Continuar" with the line selected in the editor already chosen; an empty script is written from the idea. */
export function choiceOf(script: ScriptJson, selected: number | null): AiChoice {
  const line = selected === null ? undefined : script.lines[selected];
  return { kind: script.lines.length > 0 ? 'continue' : 'whole', count: DEFAULT_COUNT, lineIds: line ? [line.id] : [], instruction: '' };
}

export const withKind = (choice: AiChoice, kind: RevisionKind): AiChoice => ({ ...choice, kind });

/** The line is chosen, or no longer chosen. */
export function withLine(choice: AiChoice, id: string): AiChoice {
  const lineIds = choice.lineIds.includes(id) ? choice.lineIds.filter((known) => known !== id) : [...choice.lineIds, id];
  return { ...choice, lineIds };
}

// The chosen lines that are still in the script, in its order.
const chosenIn = (choice: AiChoice, script: ScriptJson) => script.lines.map(({ id }) => id).filter((id) => choice.lineIds.includes(id));

/** The revision sent to the main process: only what the kind needs. */
export function revisionOf(choice: AiChoice, script: ScriptJson): RevisionFields {
  const instruction = choice.instruction.trim();
  const said = instruction ? { instruction } : {};
  if (LINE_KINDS.includes(choice.kind)) return { kind: choice.kind, lineIds: chosenIn(choice, script), ...said };
  if (choice.kind === 'continue') return { kind: 'continue', count: choice.count, ...said };
  return { kind: choice.kind, ...said };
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

/** Why the AI cannot be asked yet (the button stays off and the reason is shown), or null. */
export function choiceProblem(choice: AiChoice, script: ScriptJson): ChoiceProblem | null {
  if (choice.instruction.length > REVISION_LIMITS.instruction) return 'scriptAi.instructionLong';
  if (choice.kind !== 'whole' && script.lines.length === 0) return 'scriptAi.noLines';
  return linesProblem(choice, script) ?? countProblem(choice);
}

const changedLines = (before: ScriptJson, after: ScriptJson) =>
  after.lines.filter((line) => JSON.stringify(before.lines.find(({ id }) => id === line.id)) !== JSON.stringify(line)).length;

/** The line said after the AI's script lands (how many lines it added, changed or wrote). */
export function appliedSummary(kind: RevisionKind, before: ScriptJson, after: ScriptJson): Readonly<{ key: AppliedKey; count: number }> {
  const count = { whole: after.lines.length, continue: after.lines.length - before.lines.length, rewrite: changedLines(before, after), stage: changedLines(before, after) }[kind];
  return { key: `scriptAi.applied.${kind}`, count };
}
