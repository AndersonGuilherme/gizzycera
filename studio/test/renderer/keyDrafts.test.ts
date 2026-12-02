import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hasPendingKey, pendingKeys, savesOnPaste } from '../../src/renderer/state/keyDrafts.ts';

test('the typed keys to save: trimmed, blank ones left out (the bug: a typed key was lost on "Continuar")', () => {
  assert.deepEqual(pendingKeys({ gemini: '  AIza-typed  ', openai: '   ', fal: '' }), [['gemini', 'AIza-typed']]);
  assert.deepEqual(pendingKeys({}), []);
});

test('a key typed but not saved counts: the Accounts step can go on (it is saved on the way)', () => {
  assert.equal(hasPendingKey({ gemini: 'AIza-typed' }), true);
  assert.equal(hasPendingKey({ gemini: ' ' }), false);
});

test('a key pasted into an empty field is saved at once; a paste into a half-typed field waits for "Salvar"', () => {
  assert.equal(savesOnPaste('', ' sk-pasted '), true);
  assert.equal(savesOnPaste('', '   '), false);
  assert.equal(savesOnPaste('sk-', 'rest'), false);
});
