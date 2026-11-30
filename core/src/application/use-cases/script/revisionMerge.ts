import { DomainError } from '../../../domain/DomainError.ts';
import type { RevisionKind, ScriptRevision } from '../../../domain/idea/ScriptRevision.ts';
import { STAGE_CHANGE_FIELDS } from '../../../domain/script/StageElements.ts';
import { jsonText } from './scriptDraft.ts';

type Fields = Readonly<Record<string, unknown>>;
/** A line of script.json as JSON: its id, and every other field as it is. */
export type ScriptLine = Fields & Readonly<{ id: string }>;
/** A script.json as JSON, with the fields a revision needs. */
export type ScriptShape = Readonly<{ chapters: readonly unknown[]; lines: readonly ScriptLine[] }>;
/** The script after the AI's answer, or the problems that kept it from being one (sent back to the AI). */
export type Revised = Readonly<{ script?: ScriptShape; problems: readonly string[] }>;

type Answer = Readonly<{ fields: Fields; lines: readonly Fields[] }>;
type Merge = (answer: Answer, revision: ScriptRevision, current: ScriptShape) => Revised;

const isObject = (value: unknown): value is Fields => typeof value === 'object' && value !== null && !Array.isArray(value);

/** The script the person is editing, refused when it is not a script.json with lines that have ids. */
export function scriptShapeOf(json: unknown): ScriptShape {
  if (!isObject(json) || !Array.isArray(json.lines)) throw new DomainError('o roteiro atual precisa de "lines" (uma lista de falas)');
  const nameless = json.lines.findIndex((line) => !isObject(line) || typeof line.id !== 'string');
  if (nameless >= 0) throw new DomainError(`lines[${nameless}]: cada fala precisa de um "id" (um texto)`);
  return { ...json, chapters: Array.isArray(json.chapters) ? json.chapters : [], lines: json.lines as ScriptLine[] };
}

function parsed(text: string): unknown {
  try {
    return JSON.parse(jsonText(text));
  } catch (error) {
    return new Error(`a resposta não é um JSON válido (${(error as Error).message})`);
  }
}

function answerOf(text: string): Answer | string {
  const json = parsed(text);
  if (json instanceof Error) return json.message;
  if (!isObject(json) || !Array.isArray(json.lines)) return 'a resposta precisa de "lines" (uma lista de falas)';
  return { fields: json, lines: json.lines.map((line) => (isObject(line) ? line : {})) };
}

// Numbered ids ("01", "02"...) go on counting with the same width, as the editor's "+ Fala" does.
function freshIds(current: ScriptShape, count: number): string[] {
  const numbers = current.lines.map(({ id }) => id).filter((id) => /^\d+$/.test(id));
  const width = Math.max(2, ...numbers.map((id) => id.length));
  const last = Math.max(0, ...numbers.map(Number));
  return Array.from({ length: count }, (_value, index) => String(last + index + 1).padStart(width, '0'));
}

const whole: Merge = ({ fields, lines }) => {
  const chapters = fields.chapters;
  const named = Array.isArray(chapters) && chapters.length > 0 && chapters.every((chapter) => typeof chapter === 'string');
  if (!named) return { problems: ['a resposta precisa de "chapters" (uma lista de nomes de capítulo)'] };
  return { script: { chapters, lines: lines as ScriptLine[] }, problems: [] };
};

const continued: Merge = ({ lines }, revision, current) => {
  const count = revision.count();
  if (lines.length !== count) return { problems: [`a resposta precisa de exatamente ${count} fala(s) nova(s) em "lines" (vieram ${lines.length})`] };
  const ids = freshIds(current, count);
  const added = lines.map((line, index) => ({ ...line, id: ids[index]! }));
  return { script: { ...current, lines: [...current.lines, ...added] }, problems: [] };
};

function choiceProblems(lines: readonly Fields[], revision: ScriptRevision): string[] {
  const ids = lines.map(({ id }) => String(id));
  const missing = revision.lineIds().filter((id) => !ids.includes(id)).map((id) => `a resposta precisa da fala "${id}" (devolva cada fala pedida, com o mesmo id)`);
  const asked = revision.lineIds().join(', ');
  const extra = ids.filter((id) => !revision.touchesLine(id)).map((id) => `a fala "${id}" não foi pedida: devolva só as falas ${asked}`);
  const twice = [...new Set(ids.filter((id, index) => ids.indexOf(id) < index))].map((id) => `a fala "${id}" aparece duas vezes na resposta: devolva cada fala uma vez só`);
  return [...missing, ...extra, ...twice];
}

type LinePick = (line: ScriptLine, answer: Fields) => ScriptLine;

const without = (line: Fields, fields: readonly string[]) => Object.fromEntries(Object.entries(line).filter(([key]) => !fields.includes(key)));
const only = (line: Fields, fields: readonly string[]) => Object.fromEntries(Object.entries(line).filter(([key]) => fields.includes(key)));

// Staging decides how a line is shown, its scene elements included; who says it, what is heard and when stay as the
// person wrote them. A staging field the answer leaves out is gone: the answer is the line's whole staging.
const STAGE_FIELDS: readonly string[] = ['scene', 'pose', 'expression', 'look', 'reaction', 'beats', 'text', 'shot', ...STAGE_CHANGE_FIELDS];
// A rewrite changes what is said; the timing and the sound effect stay unless the answer sets them.
// (The music the person set stays too, unless the answer changes it at a turn of mood.)
const KEPT_ON_REWRITE = ['holdAfter', 'reading', 'sfx', 'music', 'shot'];

const stagedLine: LinePick = (line, answer) => ({ ...without(line, STAGE_FIELDS), ...only(answer, STAGE_FIELDS), id: line.id });
const rewrittenLine: LinePick = (line, answer) => ({ ...only(line, KEPT_ON_REWRITE), ...answer, id: line.id });

function replaced(lines: readonly Fields[], current: ScriptShape, pick: LinePick): ScriptShape {
  const byId = new Map(lines.map((line) => [String(line.id), line]));
  return { ...current, lines: current.lines.map((line) => (byId.has(line.id) ? pick(line, byId.get(line.id)!) : line)) };
}

const rewritten: Merge = ({ lines }, revision, current) => {
  const problems = choiceProblems(lines, revision);
  return problems.length > 0 ? { problems } : { script: replaced(lines, current, rewrittenLine), problems: [] };
};

// The words without the [brackets] that mark the beats: staging may add brackets, never change what is said.
const wordsOf = (text: unknown) => String(text ?? '').replace(/[[\]]/g, '').split(/\s+/).filter(Boolean).join(' ');

function wordProblems(lines: readonly Fields[], current: ScriptShape): string[] {
  const before = new Map(current.lines.map((line) => [line.id, wordsOf(line.text)]));
  const changed = lines.filter((line) => before.has(String(line.id)) && before.get(String(line.id)) !== wordsOf(line.text));
  return changed.map((line) => `fala ${String(line.id)}: o texto mudou (${JSON.stringify(line.text)}); aqui só mude cena, pose, expressão, olhar, beats e os elementos (${STAGE_CHANGE_FIELDS.join(', ')}); pode pôr [colchetes] nas palavras`);
}

// The fields of the line the person wrote come back with a whole line and are ignored; any other key is a mistake
// ("move" for "moves") that would otherwise vanish without a word.
const ECHOED_ON_STAGE: readonly string[] = ['id', 'chapter', 'speaker', 'pronunciation', 'holdAfter', 'reading', 'sfx', 'music'];

function unknownFieldProblems(lines: readonly Fields[]): string[] {
  const known = (key: string) => STAGE_FIELDS.includes(key) || ECHOED_ON_STAGE.includes(key);
  const unknown = lines.flatMap((line) => Object.keys(line).filter((key) => !known(key)).map((key) => ({ line: String(line.id), key })));
  return unknown.map(({ line, key }) => `fala ${line}: campo desconhecido "${key}" (aqui só valem ${STAGE_FIELDS.join(', ')})`);
}

const staged: Merge = (answer, revision, current) => {
  const problems = [...choiceProblems(answer.lines, revision), ...wordProblems(answer.lines, current), ...unknownFieldProblems(answer.lines)];
  return problems.length > 0 ? { problems } : { script: replaced(answer.lines, current, stagedLine), problems: [] };
};

const MERGES: Readonly<Record<RevisionKind, Merge>> = { whole, continue: continued, rewrite: rewritten, stage: staged };

/** The answer of the AI put into the script as the revision says; nothing is checked here but the answer's shape. */
export function revisedScript(text: string, revision: ScriptRevision, current: ScriptShape): Revised {
  const answer = answerOf(text);
  if (typeof answer === 'string') return { problems: [answer] };
  return MERGES[revision.kind()](answer, revision, current);
}
