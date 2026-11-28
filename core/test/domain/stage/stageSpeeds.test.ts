import { test } from 'node:test';
import assert from 'node:assert/strict';
import { StageFrames } from '../../../src/domain/stage/StageFrames.ts';
import { fastSteps } from '../../../src/domain/stage/stageSpeeds.ts';
import type { AnchorResolver, StageContext } from '../../../src/domain/stage/StageView.ts';
import type { StageEventJson } from '../../../src/domain/stage/StageEvents.ts';
import type { ScenarioScene } from '../../../src/domain/script/Scene.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';
import { FakeSceneLibrary } from '../../doubles/FakeSceneLibrary.ts';

const WIDE = AspectRatio.of('16:9');
const HANDS: AnchorResolver = (character) => (character === 'nina' ? { x: 600, y: 600 } : character === 'pino' ? { x: 1300, y: 600 } : undefined);
const context: StageContext = { aspect: WIDE, motion: 'standard', facts: new FakeSceneLibrary(), anchorOf: HANDS };
const BASE: ScenarioScene = {
  type: 'scenario', background: { vector: 'field' }, characters: [{ character: 'nina', position: 'left' }, { character: 'pino', position: 'right' }],
  props: [{ prop: 'ball', at: { of: 'nina', anchor: 'hand' } }], extras: [{ animal: 'cat', id: 'mimi', position: 'center' }],
};
const steps = (events: StageEventJson[], motion: StageContext['motion'] = 'standard') =>
  fastSteps(StageFrames.of({ base: BASE, events }, { ...context, motion }), { aspect: WIDE, motion, until: 240 });

test('eased moves, walks carrying a prop and throws stay under their caps: no fast step', () => {
  assert.deepEqual(steps([
    { frame: 0, changes: { moves: [{ who: 'nina', path: 'points', points: [{ x: 0.3, y: 0.76 }, { x: 0.5, y: 0.76 }] }, { who: 'mimi', path: 'exit-right' }] } },
    { frame: 70, changes: { throw: { character: 'nina', prop: 'ball', to: 'pino' } } },
  ]), []);
  assert.deepEqual(steps([{ frame: 0, changes: { moves: [{ who: 'mimi', path: 'exit-right' }] } }], 'gentle'), []);
});

test('an element that jumps (an entrance that is not its first move starts off screen) is its fastest step over the cap', () => {
  const found = steps([
    { frame: 0, changes: { moves: [{ who: 'nina', path: 'points', points: [{ x: 0.3, y: 0.76 }, { x: 0.35, y: 0.76 }] }] } },
    { frame: 40, changes: { moves: [{ who: 'nina', path: 'enter-left' }, { who: 'mimi', path: 'points', points: [{ x: 0.52, y: 0.76 }] }] } },
    { frame: 60, changes: { moves: [{ who: 'mimi', path: 'enter-right' }] } },
  ]);
  assert.deepEqual(found.map(({ who, frame }) => [who, frame]), [['nina', 39], ['mimi', 59]]);
  assert.ok(found.every(({ share }) => share > 1));
});
