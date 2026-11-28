import { test } from 'node:test';
import assert from 'node:assert/strict';
import { appliedSummary, choiceOf, choiceProblem, revisionOf, withKind, withLine } from '../../src/renderer/editor/scriptAiChoice.ts';
import type { ScriptJson } from '../../src/shared/script.ts';

const SCRIPT: ScriptJson = {
  chapters: ['A'],
  lines: [{ id: '01', chapter: 1, speaker: 'bia', text: 'Oi.' }, { id: '02', chapter: 1, speaker: 'caio', text: 'Olá.' }, { id: '03', chapter: 1, speaker: 'bia', text: 'Tchau.' }],
};
const EMPTY: ScriptJson = { chapters: ['A'], lines: [] };

test('the dialog opens on "continue" with the line selected in the editor already chosen', () => {
  assert.deepEqual(choiceOf(SCRIPT, 1), { kind: 'continue', count: 3, lineIds: ['02'], instruction: '' });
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
