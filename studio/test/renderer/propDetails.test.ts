import { test } from 'node:test';
import assert from 'node:assert/strict';
import { holderPatch, labelPatch, propDetailsOf, scalePatch, SCALES } from '../../src/renderer/editor/propDetails.ts';
import { elementsOf, withElementPatch } from '../../src/renderer/editor/sceneElements.ts';
import type { LineJson } from '../../src/shared/script.ts';

test("a prop's size, label text and who holds it are read from its JSON (absent: none)", () => {
  assert.deepEqual(propDetailsOf({ prop: 'cake', scale: 1.5, label: { text: 'Feliz', color: '#ff0000' }, at: { of: 'bia' } }), { scale: 1.5, label: 'Feliz', labelFields: { text: 'Feliz', color: '#ff0000' }, holder: 'bia' });
  assert.deepEqual(propDetailsOf({ prop: 'cake', position: 'center' }), { scale: 1, label: '', labelFields: {}, holder: undefined });
});

test('the size: 1 (the drawing as it is) leaves the field out; anything else is kept within what core accepts', () => {
  assert.deepEqual(scalePatch(1), { scale: undefined });
  assert.deepEqual(scalePatch(1.5), { scale: 1.5 });
  assert.deepEqual(scalePatch(9), { scale: 3 });
  assert.deepEqual(scalePatch(Number.NaN), { scale: undefined });
  assert.deepEqual(SCALES, [0.5, 0.75, 1, 1.25, 1.5, 2, 3]);
});

test('the label: its text (at most 40 characters) keeps the label\'s other fields; an empty text takes the label out', () => {
  assert.deepEqual(labelPatch({ text: 'Velho', color: '#ff0000' }, 'Novo'), { label: { text: 'Novo', color: '#ff0000' } });
  assert.deepEqual(labelPatch(undefined, 'x'.repeat(50)), { label: { text: 'x'.repeat(40) } });
  assert.deepEqual(labelPatch({ text: 'Velho' }, '   '), { label: undefined });
});

test('who holds it: a character takes it in hand (no position); nobody puts it back on stage at a place', () => {
  assert.deepEqual(holderPatch('bia', 'left'), { at: { of: 'bia' }, position: undefined });
  assert.deepEqual(holderPatch(undefined, 'left'), { at: undefined, position: 'left' });
  assert.deepEqual(holderPatch(undefined, undefined), { at: undefined, position: 'center' });
});

test("a scene's prop shows its details as a row, and a holder patch lands in the scene's JSON", () => {
  const line: LineJson = { id: '1', chapter: 1, speaker: 'bia', text: 'Oi', scene: { type: 'scenario', props: [{ prop: 'cake', id: 'cake', position: 'center' }] } };
  const held = withElementPatch(line, 'cake', holderPatch('bia', 'center'));
  assert.deepEqual((held.scene as { props: unknown[] }).props, [{ prop: 'cake', id: 'cake', at: { of: 'bia' } }]);
  assert.deepEqual(elementsOf(withElementPatch(held, 'cake', labelPatch(undefined, 'Bolo'))).map(({ holder, label, scale }) => [holder, label, scale]), [['bia', 'Bolo', 1]]);
});
