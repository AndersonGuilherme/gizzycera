import { test } from 'node:test';
import assert from 'node:assert/strict';
import { appliedSummary, choiceOf, choiceProblem, kindsOffered, revisionOf, suggestionsLength, withKind, withLine } from '../../src/renderer/editor/scriptAiChoice.ts';
import type { ScriptJson } from '../../src/shared/script.ts';

const SCRIPT: ScriptJson = {
  chapters: ['A'],
  lines: [{ id: '01', chapter: 1, speaker: 'bia', text: 'Oi.' }, { id: '02', chapter: 1, speaker: 'caio', text: 'Olá.' }, { id: '03', chapter: 1, speaker: 'bia', text: 'Tchau.' }],
};
const EMPTY: ScriptJson = { chapters: ['A'], lines: [] };

test('the dialog opens on "continue" with the line selected in the editor already chosen', () => {
  assert.deepEqual(choiceOf(SCRIPT, 1), { kind: 'continue', count: 3, lineIds: ['02'], instruction: '', suggestions: '' });
  assert.deepEqual(choiceOf(SCRIPT, null).lineIds, []);
  assert.equal(choiceOf(EMPTY, null).kind, 'whole', 'an empty script is written from the idea');
});

test('choosing lines toggles them, kept in the script order', () => {
  const choice = withLine(withLine(choiceOf(SCRIPT, 2), '01'), '02');
  assert.deepEqual(revisionOf(withKind(choice, 'rewrite'), SCRIPT).lineIds, ['01', '02', '03']);
  assert.deepEqual(withLine(choice, '03').lineIds, ['01', '02']);
});

test('the revision sent carries only what its kind needs, and the instruction trimmed', () => {
  const choice = { ...choiceOf(SCRIPT, 0), instruction: '  mais curto  ' };
  assert.deepEqual(revisionOf(withKind(choice, 'rewrite'), SCRIPT), { kind: 'rewrite', lineIds: ['01'], instruction: 'mais curto' });
  assert.deepEqual(revisionOf(withKind(choice, 'stage'), SCRIPT), { kind: 'stage', lineIds: ['01'], instruction: 'mais curto' });
  assert.deepEqual(revisionOf({ ...choice, kind: 'continue', count: 5 }, SCRIPT), { kind: 'continue', count: 5, instruction: 'mais curto' });
  assert.deepEqual(revisionOf({ ...choice, kind: 'whole', instruction: '' }, SCRIPT), { kind: 'whole' });
});

test('a line that left the script is not sent', () => {
  const choice = { ...choiceOf(SCRIPT, 0), kind: 'rewrite' as const, lineIds: ['01', '09'] };
  assert.deepEqual(revisionOf(choice, SCRIPT).lineIds, ['01']);
});

test('what keeps the AI from being asked: no lines chosen, no lines to continue or change, an out-of-range count, a long text', () => {
  assert.equal(choiceProblem(withKind(choiceOf(SCRIPT, null), 'rewrite'), SCRIPT), 'scriptAi.pickLines');
  assert.equal(choiceProblem(withKind(choiceOf(SCRIPT, null), 'continue'), SCRIPT), null);
  assert.equal(choiceProblem(withKind(choiceOf(EMPTY, null), 'continue'), EMPTY), 'scriptAi.noLines');
  assert.equal(choiceProblem({ ...choiceOf(SCRIPT, null), count: 21 }, SCRIPT), 'scriptAi.countRange');
  assert.equal(choiceProblem({ ...choiceOf(SCRIPT, null), count: 0 }, SCRIPT), 'scriptAi.countRange');
  assert.equal(choiceProblem({ ...choiceOf(SCRIPT, null), instruction: 'x'.repeat(601) }, SCRIPT), 'scriptAi.instructionLong');
  assert.equal(choiceProblem(withKind(choiceOf(SCRIPT, 0), 'stage'), SCRIPT), null);
  assert.equal(choiceProblem(withKind(choiceOf(SCRIPT, null), 'whole'), SCRIPT), null);
});

test('more lines chosen than the AI is sent at once (40) is said before asking, not refused after', () => {
  const long = { ...SCRIPT, lines: Array.from({ length: 41 }, (_line, index) => ({ id: String(index + 1), chapter: 1, speaker: 'bia', text: 'Oi.' })) };
  const all = { ...withKind(choiceOf(long, null), 'rewrite'), lineIds: long.lines.map(({ id }) => id) };
  assert.equal(choiceProblem(all, long), 'scriptAi.tooManyLines');
  assert.equal(choiceProblem({ ...all, lineIds: all.lineIds.slice(0, 40) }, long), null);
});

test('after it lands: what changed, said in one line', () => {
  const longer = { ...SCRIPT, lines: [...SCRIPT.lines, { id: '04', chapter: 1, speaker: 'bia', text: 'Mais.' }] };
  assert.deepEqual(appliedSummary('continue', SCRIPT, longer), { key: 'scriptAi.applied.continue', count: 1 });
  assert.deepEqual(appliedSummary('rewrite', SCRIPT, SCRIPT), { key: 'scriptAi.applied.rewrite', count: 0 });
  const rewritten = { ...SCRIPT, lines: SCRIPT.lines.map((line, index) => (index === 1 ? { ...line, text: 'Ei.' } : line)) };
  assert.deepEqual(appliedSummary('rewrite', SCRIPT, rewritten), { key: 'scriptAi.applied.rewrite', count: 1 });
  assert.deepEqual(appliedSummary('whole', SCRIPT, { chapters: ['B'], lines: [SCRIPT.lines[0]!] }), { key: 'scriptAi.applied.whole', count: 1 });
});

test('the episode kinds (the next part, the blocks) are offered only in a project with an episode', () => {
  assert.deepEqual([...kindsOffered(false)], ['whole', 'continue', 'rewrite', 'stage']);
  assert.deepEqual([...kindsOffered(true)], ['whole', 'continue', 'rewrite', 'stage', 'part', 'blocks']);
});

test('the pasted suggestions go in their own field, trimmed, never in the instruction', () => {
  const choice = { ...withKind(choiceOf(SCRIPT, null), 'part'), suggestions: '  o gato voa\nele acha um mapa  ', instruction: ' curto ' };
  assert.deepEqual(revisionOf(choice, SCRIPT), { kind: 'part', suggestions: 'o gato voa\nele acha um mapa', instruction: 'curto' });
  assert.deepEqual(revisionOf({ ...choice, suggestions: '   ', instruction: '' }, SCRIPT), { kind: 'part' });
  assert.deepEqual(revisionOf({ ...choice, kind: 'blocks' }, SCRIPT), { kind: 'blocks', instruction: 'curto' }, 'only a part takes suggestions');
  assert.deepEqual(revisionOf({ ...choice, kind: 'continue' }, SCRIPT), { kind: 'continue', count: 3, instruction: 'curto' });
});

test('more than 2 000 characters of suggestions (after trimming) keep the AI from being asked', () => {
  const part = withKind(choiceOf(SCRIPT, null), 'part');
  assert.equal(choiceOf(SCRIPT, null).suggestions, '');
  assert.equal(choiceProblem({ ...part, suggestions: 'x'.repeat(2001) }, SCRIPT), 'scriptAi.suggestionsLong');
  assert.equal(choiceProblem({ ...part, suggestions: ` ${'x'.repeat(2000)}\n` }, SCRIPT), null);
  assert.equal(choiceProblem({ ...part, kind: 'continue', suggestions: 'x'.repeat(2001) }, SCRIPT), null, 'a kind that sends none');
  assert.equal(choiceProblem(withKind(choiceOf(SCRIPT, null), 'blocks'), SCRIPT), null);
  assert.equal(choiceProblem(withKind(choiceOf(EMPTY, null), 'part'), EMPTY), 'scriptAi.noLines');
  assert.equal(suggestionsLength({ ...part, suggestions: '  abc ' }), 3);
});

test('after a part or the blocks land: how many lines are new', () => {
  const longer = { ...SCRIPT, lines: [...SCRIPT.lines, { id: '04', chapter: 1, speaker: 'bia', text: 'Mais.' }, { id: '05', chapter: 1, speaker: 'bia', text: 'E mais.' }] };
  assert.deepEqual(appliedSummary('part', SCRIPT, longer), { key: 'scriptAi.applied.part', count: 2 });
  const blocks = { ...SCRIPT, lines: [{ id: '04', chapter: 1, speaker: 'bia', text: 'Gancho.' }, ...SCRIPT.lines] };
  assert.deepEqual(appliedSummary('blocks', SCRIPT, blocks), { key: 'scriptAi.applied.blocks', count: 1 });
});
