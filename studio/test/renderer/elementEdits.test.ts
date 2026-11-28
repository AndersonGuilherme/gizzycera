import { test } from 'node:test';
import assert from 'node:assert/strict';
import { elementAddition, elementEditKey, withLineChanged } from '../../src/renderer/editor/elementEdits.ts';
import { edited, historyOf, undone } from '../../src/renderer/editor/editorHistory.ts';
import { elementsOf, withElement, withElementPatch } from '../../src/renderer/editor/sceneElements.ts';
import type { ScriptJson } from '../../src/shared/script.ts';
import { CAT, INHERITING, KITE, OPENING } from './elementFixtures.ts';

const script = (lines = [OPENING, INHERITING]): ScriptJson => ({ chapters: ['x'], lines });

test('an addition knows the fresh id it gives, so the new element becomes the chosen one (even after the animals)', () => {
  const withCat = script([withElement(OPENING, CAT, 'far-left'), INHERITING]);
  const { id, change } = elementAddition(withCat, 0, { entry: KITE, place: 'center', cast: [] });
  const after = withLineChanged(withCat, 0, change);
  assert.equal(id, 'kite');
  assert.deepEqual(elementsOf(after.lines[0]!).find((item) => item.id === id)?.kind, 'prop');
  assert.equal(elementsOf(after.lines[0]!).at(-1)?.id, 'cat', 'the animals stay last: the last row is not the new one');
});

test('the ids of the whole scene run and the cast are taken: a kite added at line 1 below a later kite gets kite-2', () => {
  const later = { ...INHERITING, props: [{ id: 'kite', prop: 'kite', position: 'left' }] };
  const lines = [OPENING, INHERITING, later];
  assert.equal(elementAddition(script(lines), 1, { entry: KITE, place: 'center', cast: [] }).id, 'kite-2');
  assert.equal(elementAddition(script([OPENING]), 0, { entry: CAT, place: 'left', cast: ['cat'] }).id, 'cat-2');
});

test('one action is one step to undo: a drag (or nudges) on one element under one key, an addition a step of its own', () => {
  let history = historyOf(script());
  const { change } = elementAddition(history.present, 0, { entry: KITE, place: 'center', cast: [] });
  history = edited(history, withLineChanged(history.present, 0, change));
  const key = elementEditKey(0, 'kite', 'position');
  for (const [at, x] of [[1000, 0.2], [1100, 0.3], [1200, 0.4]] as const) {
    history = edited(history, withLineChanged(history.present, 0, (line) => withElementPatch(line, 'kite', { position: { x, y: 0.5 } })), { key, at });
  }
  assert.equal(history.past.length, 2, 'the addition, then the whole drag');
  history = undone(history);
  assert.deepEqual(elementsOf(history.present.lines[0]!).map(({ place }) => place), ['center']);
  assert.notEqual(elementEditKey(0, 'kite', 'motion'), key);
  assert.notEqual(elementEditKey(0, 'kite-2', 'position'), key);
});
