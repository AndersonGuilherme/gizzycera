import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Chapter } from '../../../src/domain/script/Chapter.ts';
import { Line, type LineData } from '../../../src/domain/script/Line.ts';
import { scenePairs } from '../../../src/domain/script/scenePairs.ts';
import type { ScenarioScene } from '../../../src/domain/script/Scene.ts';
import { CharacterId } from '../../../src/domain/values/CharacterId.ts';

const SCENE: ScenarioScene = {
  type: 'scenario',
  background: {},
  characters: [{ character: 'nina', position: 'left' }, { character: 'fofo', position: 'right' }],
  extras: [{ animal: 'cat', id: 'cat', position: 'center' }],
};
const line = (data: Partial<LineData>): Line => Line.of(CharacterId.of('nina'), { id: '01', chapter: Chapter.of(1), text: 'Oi [já].', scene: SCENE, ...data });

test('a beat hug gives that pair', () => {
  assert.deepEqual(scenePairs(line({ beats: [{ hug: { between: ['fofo', 'nina'] } }] })), [['fofo', 'nina']]);
});

test('the line touch, high-five and holding hands give their pairs', () => {
  assert.deepEqual(scenePairs(line({ touch: { by: 'nina', target: 'fofo', kind: 'tickle' } })), [['nina', 'fofo']]);
  assert.deepEqual(scenePairs(line({ highFive: { between: ['nina', 'fofo'] } })), [['nina', 'fofo']]);
  assert.deepEqual(scenePairs(line({ holdHands: { between: ['nina', 'fofo'] } })), [['nina', 'fofo']]);
});

test('a touch on an extra gives no pair, and neither does a line without interactions', () => {
  assert.deepEqual(scenePairs(line({ touch: { by: 'nina', target: 'cat', kind: 'pat' } })), []);
  assert.deepEqual(scenePairs(line({})), []);
});

test('the scene of a line with a pair carries it as together; one without carries nothing new', () => {
  const hugging = line({ hug: { between: ['nina', 'fofo'] } }).scene() as ScenarioScene;
  assert.deepEqual(hugging.together, [['nina', 'fofo']]);
  assert.deepEqual(line({}).scene(), SCENE);
  assert.equal(line({ scene: undefined }).scene(), undefined);
});
