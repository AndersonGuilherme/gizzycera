import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OTHER, choiceOf, valueOf } from '../../src/renderer/idea/choiceField.ts';

const LABELS = { fun: 'Divertido e leve', calm: 'Calmo e acolhedor' } as const;

test('a value typed or chosen is the option with that label; any other text is "Outro" with that text', () => {
  assert.deepEqual(choiceOf('Divertido e leve', LABELS, false), { choice: 'fun', other: '' });
  assert.deepEqual(choiceOf('  Calmo e acolhedor ', LABELS, false), { choice: 'calm', other: '' });
  assert.deepEqual(choiceOf('sarcástico', LABELS, false), { choice: OTHER, other: 'sarcástico' });
  assert.deepEqual(choiceOf('', LABELS, false), { choice: '', other: '' }, 'nothing chosen yet');
});

test('"Outro…" chosen with nothing typed yet keeps its text box open', () => {
  assert.deepEqual(choiceOf('', LABELS, true), { choice: OTHER, other: '' });
  assert.deepEqual(choiceOf('Divertido e leve', LABELS, true), { choice: OTHER, other: 'Divertido e leve' }, 'the text stays to be edited');
});

test('the value sent is the option label, the text typed for "Outro…", or nothing', () => {
  assert.equal(valueOf('fun', 'ignored', LABELS), 'Divertido e leve');
  assert.equal(valueOf(OTHER, 'misterioso', LABELS), 'misterioso');
  assert.equal(valueOf('', 'x', LABELS), '');
  assert.equal(valueOf('unknown', '', LABELS), '');
});
