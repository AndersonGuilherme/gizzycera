import { test } from 'node:test';
import assert from 'node:assert/strict';
import { StageState } from '../../../src/domain/stage/StageState.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';
import type { ScenarioScene } from '../../../src/domain/script/Scene.ts';

const FIELD: ScenarioScene = {
  type: 'scenario', background: { vector: 'field' },
  characters: [{ character: 'nina', position: 'left' }, { character: 'pino', position: 'right' }],
  props: [{ prop: 'flower', at: { of: 'nina', anchor: 'hand' } }, { prop: 'feather', position: 'center' }],
  extras: [{ animal: 'cat', id: 'fofo', position: 'far-right' }],
};
const stage = () => StageState.of(FIELD, AspectRatio.of('16:9'));

test('a touch may target a character or an extra, with a prop in the toucher\'s hand', () => {
  const touched = stage().apply({ touch: { by: 'nina', target: 'fofo', kind: 'tickle', at: 'nose', with: 'flower' } })
    .apply({ touch: { by: 'nina', target: 'pino', kind: 'poke' } });
  assert.deepEqual(touched.problems(), []);
});

test('a prop given to the toucher is in its hand', () => {
  const given = stage().apply({ give: { from: 'nina', to: 'pino', prop: 'flower' }, touch: { by: 'pino', target: 'nina', kind: 'touch', with: 'flower' } });
  assert.deepEqual(given.problems(), []);
});

test('a touch "with" a prop on the floor, or in someone else\'s hand, is a problem', () => {
  assert.deepEqual(stage().apply({ touch: { by: 'nina', target: 'pino', kind: 'touch', with: 'feather' } }).problems(), ['"feather" não está na mão de nina']);
  assert.deepEqual(stage().apply({ touch: { by: 'pino', target: 'nina', kind: 'touch', with: 'flower' } }).problems(), ['"flower" não está na mão de pino']);
});

test('an unknown toucher, target or prop is not on stage', () => {
  assert.deepEqual(stage().apply({ touch: { by: 'nina', target: 'x', kind: 'pat' } }).problems(), ['"x" não está em cena nesta fala']);
  assert.deepEqual(stage().apply({ touch: { by: 'y', target: 'pino', kind: 'pat' } }).problems(), ['"y" não está em cena nesta fala']);
  assert.deepEqual(stage().apply({ touch: { by: 'nina', target: 'pino', kind: 'pat', with: 'z' } }).problems(), ['"z" não está em cena nesta fala']);
});

test('the toucher must be a character: a prop does not touch', () => {
  assert.deepEqual(stage().apply({ touch: { by: 'feather', target: 'pino', kind: 'pat' } }).problems(), ['"feather" não está em cena nesta fala']);
});

test('a touch on a prop is refused: only characters and extras are touched', () => {
  assert.deepEqual(stage().apply({ touch: { by: 'nina', target: 'feather', kind: 'poke' } }).problems(), ['"feather" não está em cena nesta fala']);
});

test('a touch changes no scene field', () => {
  const touched = stage().apply({ touch: { by: 'nina', target: 'fofo', kind: 'pat', with: 'flower', reaction: { body: 'bob' } } });
  assert.deepEqual(touched.toScene(), stage().toScene());
});

// In the fixed order: high-five, then release, then holding hands, then hug (one of a pair busy in an earlier contact
// of the line skips the later one, so the missing ids sit in pairs of free characters).
test('high-five, holding hands, release and hug need both ids on stage and change no scene field', () => {
  const pair = { between: ['nina', 'pino'] as const };
  const paired = stage().apply({ highFive: pair, holdHands: pair, release: ['nina', 'pino'], hug: pair });
  assert.deepEqual(paired.problems(), []);
  assert.deepEqual(paired.toScene(), stage().toScene());
  const missing = stage().apply({ highFive: { between: ['nina', 'x'] }, holdHands: { between: ['y', 'pino'] }, release: ['nina', 'w'], hug: { between: ['v', 'fofo'] } });
  assert.deepEqual(missing.problems(), ['"x" não está em cena nesta fala', '"w" não está em cena nesta fala', '"y" não está em cena nesta fala', '"v" não está em cena nesta fala']);
});

test('no hands are held until a line holds them', () => {
  assert.deepEqual(stage().bonds(), []);
});
