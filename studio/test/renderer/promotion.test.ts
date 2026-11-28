import { test } from 'node:test';
import assert from 'node:assert/strict';
import { castFileChoice, crowdedLimit, promotedExtra, promotedName } from '../../src/renderer/editor/promotion.ts';
import { CAT, KITE, OPENING } from './elementFixtures.ts';

test('promoting an extra moves it from extras to characters, keeping where it stands', () => {
  const line = { ...OPENING, scene: { ...(OPENING.scene as object), extras: [{ animal: 'cat', id: 'cat', position: 'far-left' }, { animal: 'bird', id: 'bird', position: 'sky-left' }] } };
  const promoted = promotedExtra(line, 'cat', 'mia').scene as { extras: unknown[]; characters: unknown[] };
  assert.deepEqual(promoted.extras, [{ animal: 'bird', id: 'bird', position: 'sky-left' }]);
  assert.deepEqual(promoted.characters, [{ character: 'mia', position: 'left' }]);
});

test('the cast file choice carries the animal\'s rig and parameters', () => {
  assert.deepEqual(castFileChoice(CAT, 'mia', 'Mia'), { id: 'mia', name: 'Mia', rig: 'quadruped', parameters: { animal: 'cat' } });
});

test('a point stays a point, a center place stands at center; the last extra leaves no empty list; characters already there stay first', () => {
  const scene = { ...(OPENING.scene as object), characters: [{ character: 'nina', position: 'right' }], extras: [{ animal: 'cat', id: 'cat', position: { x: 0.4, y: 0.8 } }] };
  const promoted = promotedExtra({ ...OPENING, scene }, 'cat', 'mia').scene as Record<string, unknown>;
  assert.equal('extras' in promoted, false);
  assert.deepEqual(promoted.characters, [{ character: 'nina', position: 'right' }, { character: 'mia', position: { x: 0.4, y: 0.8 } }]);
  const centered = promotedExtra({ ...OPENING, scene: { ...scene, extras: [{ animal: 'cat', id: 'cat', position: 'sky-center' }] } }, 'cat', 'mia').scene as { characters: unknown[] };
  assert.deepEqual(centered.characters.at(-1), { character: 'mia', position: 'center' });
});

test('an id the line has no extra for, or a line without a scene, comes back unchanged', () => {
  assert.equal(promotedExtra(OPENING, 'cat', 'mia'), OPENING);
  const talk = { ...OPENING, scene: { type: 'talk' } };
  assert.equal(promotedExtra(talk, 'cat', 'mia'), talk);
});

test('the name offered first is the animal\'s in the project language, and its id a plain one', () => {
  assert.deepEqual(promotedName(CAT, 'pt-BR'), { name: 'Gato', id: 'gato' });
  assert.deepEqual(promotedName({ ...CAT, names: { 'pt-BR': 'cão', en: 'dog' } }, 'pt-BR'), { name: 'Cão', id: 'cao' });
  assert.deepEqual(promotedName(CAT, 'en'), { name: 'Cat', id: 'cat' });
});

test('a prop has no cast file choice (only an animal talks)', () => {
  assert.throws(() => castFileChoice(KITE, 'kite', 'Pipa'));
});

test('one more character than the aspect holds is said before the promotion (the check would refuse the scene)', () => {
  const two = { ...OPENING, scene: { ...(OPENING.scene as object), characters: [{ character: 'bia', position: 'left' }, { character: 'caio', position: 'right' }] } };
  assert.equal(crowdedLimit(two, '9:16'), 2);
  assert.equal(crowdedLimit(two, '16:9'), undefined);
  assert.equal(crowdedLimit(OPENING, '9:16'), undefined);
});
