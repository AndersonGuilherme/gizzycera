import { test } from 'node:test';
import assert from 'node:assert/strict';
import { filledShot, insertIdsOf, isShotProblem, shotFormOf, shotSlotsOf } from '../../src/renderer/editor/shotChanges.ts';
import type { LineJson } from '../../src/shared/script.ts';
import portuguese from '../../src/shared/i18n/script.pt-BR.json' with { type: 'json' };
import english from '../../src/shared/i18n/script.en.json' with { type: 'json' };

const LISTS = { characters: ['nina', 'fofo'], inserts: ['kite', 'cat'] };
const line = (shot?: unknown): LineJson => ({ id: '02', chapter: 1, speaker: 'fofo', text: 'Psiu!', ...(shot === undefined ? {} : { shot }) });

test('a two-shot offers two character pickers; a close, a medium and a reaction one; an insert one prop or extra; wide none', () => {
  assert.deepEqual(shotSlotsOf('two'), { count: 2, list: 'characters' });
  assert.deepEqual(['close', 'medium', 'reaction'].map(shotSlotsOf), Array(3).fill({ count: 1, list: 'characters' }));
  assert.deepEqual(shotSlotsOf('insert'), { count: 1, list: 'inserts' });
  assert.deepEqual(shotSlotsOf('wide'), { count: 0, list: 'characters' });
  assert.deepEqual(shotSlotsOf(undefined), { count: 0, list: 'characters' });
});

test('choosing a two-shot writes two different characters; a picked one is kept', () => {
  assert.deepEqual(filledShot({ type: 'two', who: [] }, LISTS), { type: 'two', who: ['nina', 'fofo'] });
  assert.deepEqual(filledShot({ type: 'two', who: ['fofo'] }, LISTS), { type: 'two', who: ['fofo', 'nina'] });
  assert.deepEqual(filledShot({ type: 'two', who: ['fofo', 'nina'] }, LISTS), { type: 'two', who: ['fofo', 'nina'] });
});

test('a one-subject shot writes a bare id from its list; one not in the list is replaced; wide has no who', () => {
  assert.deepEqual(filledShot({ type: 'close', who: ['fofo'] }, LISTS), { type: 'close', who: 'fofo' });
  assert.deepEqual(filledShot({ type: 'insert', who: ['fofo'] }, LISTS), { type: 'insert', who: 'kite' });
  assert.deepEqual(filledShot({ type: 'wide', who: ['fofo'] }, LISTS), { type: 'wide' });
});

test('clearing the type takes the shot out; too few on stage leaves who out (the check says so)', () => {
  assert.equal(filledShot({ type: undefined, who: ['nina'] }, LISTS), undefined);
  assert.deepEqual(filledShot({ type: 'two', who: [] }, { characters: ['fofo'], inserts: [] }), { type: 'two' });
});

test('the form of a line: its type and who as a list (none: automatic)', () => {
  assert.deepEqual(shotFormOf(line()), { type: undefined, who: [] });
  assert.deepEqual(shotFormOf(line({ type: 'close', who: 'fofo' })), { type: 'close', who: ['fofo'] });
  assert.deepEqual(shotFormOf(line({ type: 'two', who: ['nina', 'fofo'] })), { type: 'two', who: ['nina', 'fofo'] });
  assert.deepEqual(shotFormOf(line('close')), { type: undefined, who: [] });
});

test('the insert offers the props and extras on stage: every named id that is not of the cast', () => {
  assert.deepEqual(insertIdsOf({ nina: 'Nina', kite: 'Pipa', cat: 'Gato' }, ['nina', 'fofo']), ['kite', 'cat']);
});

test("the check's shot problems: the shot field, and the rules' messages about a shot", () => {
  const problem = (field: string | null, message: string) => ({ line: 1, field, message });
  assert.equal(isShotProblem(problem('shot', 'type: inválido')), true);
  assert.equal(isShotProblem(problem(null, 'um plano de dois precisa de dois personagens diferentes')), true);
  assert.equal(isShotProblem(problem(null, 'plano "close": "nina" não está em cena nesta fala')), true);
  assert.equal(isShotProblem(problem(null, 'câmera com alvo dentro de um plano fechado é ignorada')), true);
  assert.equal(isShotProblem(problem('touch', 'quem toca precisa de mãos')), false);
});

test('every shot type and the shot labels are named in both languages', () => {
  const keys = ['wide', 'close', 'medium', 'two', 'insert', 'reaction'].map((type) => `shot.${type}`);
  const named = (messages: Record<string, string>) => [...keys, 'editor.shot', 'editor.shotAuto', 'editor.shotWho'].every((key) => typeof messages[key] === 'string');
  assert.equal(named(portuguese), true);
  assert.equal(named(english), true);
  assert.deepEqual([portuguese['shot.two' as keyof typeof portuguese], english['shot.two' as keyof typeof english]], ['Os dois', 'Two-shot']);
});
