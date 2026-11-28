import type { CheckedMove, EditorProblem, ScriptJson } from '../../shared/script.ts';
import type { Validation, ValidationProblem } from '../ports/ScriptCore.ts';

// `lines[3].beats[0].pose` → the line 3, its field `beats` and the rest of the path inside it, `[0].pose`.
const LINE_PATH = /^lines\[(\d+)\]\.?((\w+)?.*)$/;

function byLineId(problem: ValidationProblem, script: ScriptJson): EditorProblem | undefined {
  if (!problem.lineId) return undefined;
  const index = script.lines.findIndex(({ id }) => id === problem.lineId);
  return { line: index < 0 ? null : index, field: null, message: index < 0 ? `${problem.lineId}: ${problem.message}` : problem.message };
}

const linePathOf = ({ file, path = '' }: ValidationProblem) => (file === 'script.json' ? LINE_PATH.exec(path) : null);

const insideField = (inner: string, field: string | null) => inner.slice(field?.length ?? 0).replace(/^\./, '');

function byPath(problem: ValidationProblem): EditorProblem | undefined {
  const found = linePathOf(problem);
  if (!found) return undefined;
  const [, index, inner = '', field = null] = found;
  const rest = insideField(inner, field);
  return { line: Number(index), field, message: rest ? `${rest}: ${problem.message}` : problem.message };
}

// A problem of another file, or of the script as a whole: the file and the field in front of the message.
function wholeProject(problem: ValidationProblem): EditorProblem {
  const place = [problem.file, problem.path].filter(Boolean).join(' › ');
  return { line: null, field: null, message: place ? `${place}: ${problem.message}` : problem.message };
}

/** Where a problem of the check goes in the editor: next to its line (by id or by path) or in the project panel. */
export function editorProblemOf(problem: ValidationProblem, script: ScriptJson): EditorProblem {
  return byLineId(problem, script) ?? byPath(problem) ?? wholeProject(problem);
}

type Move = Readonly<{ who?: unknown; path?: unknown; to?: unknown }>;
const moveIn = (moves: unknown, who: string): Move | undefined => (Array.isArray(moves) ? (moves as Move[]).find((move) => move?.who === who) : undefined);

/**
 * The moves' safe minimums by line index, with the path and target of the move as the checked script wrote it (the
 * editor compares them with the move as it is now); a line or a move the script no longer has is left out.
 */
export function movesOf(validation: Validation, script: ScriptJson): readonly CheckedMove[] {
  return (validation.moves ?? []).flatMap(({ lineId, who, seconds }) => {
    const line = script.lines.findIndex(({ id }) => id === lineId);
    const move = moveIn(script.lines[line]?.moves, who);
    if (move === undefined) return [];
    return [{ line, who, path: String(move.path), ...(move.to === undefined ? {} : { to: move.to }), seconds }];
  });
}
