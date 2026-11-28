import type { LineJson, ScriptJson } from '../../../shared/script.ts';
import type { RevisionFields, RevisionKind } from '../../../shared/scriptAi.ts';

type Line = Readonly<Record<string, unknown>>;
type Texts = Readonly<{ added: string; rewritten: string; whole: readonly string[]; chapter: string }>;

// The rehearsal answers' texts, in the language the request asks for.
const TEXTS: Readonly<Record<'pt-BR' | 'en', Texts>> = {
  'pt-BR': { added: 'E a história continua, fala {number}.', rewritten: 'Fala reescrita, mais curta.', whole: ['Tudo recomeça aqui.', 'E agora a história é outra.'], chapter: 'De novo' },
  en: { added: 'And the story goes on, line {number}.', rewritten: 'A rewritten, shorter line.', whole: ['It all starts again here.', 'And now the story is a new one.'], chapter: 'Again' },
};

// The fields that need [brackets] in the text: a new text has none, so they go with it.
const withoutBeats = (line: Line): Line => Object.fromEntries(Object.entries(line).filter(([key]) => key !== 'beats'));
const chosen = (script: ScriptJson, revision: RevisionFields) => script.lines.filter(({ id }) => revision.lineIds?.includes(id));

function continued(script: ScriptJson, revision: RevisionFields, texts: Texts): Line[] {
  const last = script.lines.at(-1);
  const base = { chapter: last?.chapter ?? 1, speaker: last?.speaker ?? '' };
  return Array.from({ length: revision.count ?? 1 }, (_value, index) => ({ ...base, text: texts.added.replace('{number}', String(index + 1)) }));
}

function whole(script: ScriptJson, texts: Texts): Line[] {
  const opening = script.lines[0] as LineJson;
  return texts.whole.map((text, index) => ({ ...(index === 0 ? withoutBeats(opening) : { speaker: opening.speaker }), id: `0${index + 1}`, chapter: 1, text }));
}

// Staging may add scene elements from the library: a line that opens a scenario gets a ball beside the characters.
const BALL = { prop: 'ball', id: 'rehearsal-ball', position: 'far-right' } as const;

function staged(line: Line): Line {
  const scene = line.scene as Line | undefined;
  if (scene?.type !== 'scenario') return { ...line, expression: 'happy' };
  const props = ((scene.props ?? []) as readonly Line[]).filter(({ id }) => id !== BALL.id);
  return { ...line, expression: 'happy', scene: { ...scene, props: [...props, BALL] } };
}

const ANSWERS: Readonly<Record<RevisionKind, (script: ScriptJson, revision: RevisionFields, texts: Texts) => Line[]>> = {
  whole: (script, _revision, texts) => whole(script, texts),
  continue: continued,
  rewrite: (script, revision, texts) => chosen(script, revision).map((line) => ({ ...withoutBeats(line), text: texts.rewritten })),
  stage: (script, revision) => chosen(script, revision).map(staged),
};

/**
 * The answer a pretend text AI gives a revision in rehearsal mode: short and valid for the script it is given.
 * `broken` gives its first line a pose that does not exist, which core sends back for repair.
 */
export function rehearsalRevision(script: ScriptJson, revision: RevisionFields, options: Readonly<{ english: boolean; broken: boolean }>): unknown {
  const texts = TEXTS[options.english ? 'en' : 'pt-BR'];
  const lines = ANSWERS[revision.kind](script, revision, texts);
  const answered = options.broken ? lines.map((line, index) => (index === 0 ? { ...line, pose: 'dance' } : line)) : lines;
  return revision.kind === 'whole' ? { chapters: [texts.chapter], lines: answered } : { lines: answered };
}
