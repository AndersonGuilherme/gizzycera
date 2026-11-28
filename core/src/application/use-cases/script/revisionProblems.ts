import { DomainError } from '../../../domain/DomainError.ts';
import type { RevisionKind } from '../../../domain/idea/ScriptRevision.ts';
import type { DraftReview } from './draftReview.ts';
import type { ScriptShape } from './revisionMerge.ts';

const SCRIPT_FILE = 'script.json';

/**
 * A problem named as the editor names the line: "Fala 3 › pose: …" instead of "script.json › lines[2].pose: …", and
 * "Fala 3: …" instead of the check's "fala <id>: …".
 */
export function readableProblem(problem: string, script: ScriptShape): string {
  const byPath = problem.replace(/^script\.json › lines\[(\d+)\]\.?/, (_whole, index: string) => `Fala ${Number(index) + 1} › `).replace(/ › :/, ':');
  return byPath.replace(/^fala (\S+): /, (whole, id: string) => {
    const place = script.lines.findIndex((line) => line.id === id);
    return place < 0 ? whole : `Fala ${place + 1}: `;
  });
}

export const readableProblems = (problems: readonly string[], script: ScriptShape): string[] => problems.map((problem) => readableProblem(problem, script));

// What must load before the AI is asked: the project and its cast always; the script too, unless it is replaced whole.
function blocking(review: DraftReview, kind: RevisionKind): readonly string[] {
  return kind === 'whole' ? review.load.filter((problem) => !problem.startsWith(SCRIPT_FILE)) : review.load;
}

/**
 * Refuses, before any estimate or call, a revision of a project that does not load: its old problems would hide the
 * new ones (the check cannot run). The message lists what to fix first.
 */
export function requireLoadable(review: DraftReview, kind: RevisionKind, script: ScriptShape): void {
  const problems = blocking(review, kind);
  if (problems.length === 0) return;
  const list = readableProblems(problems, script).map((problem) => `- ${problem}`);
  throw new DomainError(['o projeto tem problemas que impedem a IA de conferir o resultado; corrija primeiro:', ...list].join('\n'));
}
