import { test } from 'node:test';
import assert from 'node:assert/strict';
import { phaseNeighbours, phaseNumberOf } from '../../src/renderer/project/phaseNav.ts';

const STAGES = ['script', 'cast', 'scenarios', 'voices', 'video'] as const;

test('each phase knows the one before and the one after; the script has no phase before it here, the video none after', () => {
  assert.deepEqual(phaseNeighbours(STAGES, 'script'), { next: 'cast' });
  assert.deepEqual(phaseNeighbours(STAGES, 'cast'), { previous: 'script', next: 'scenarios' });
  assert.deepEqual(phaseNeighbours(STAGES, 'voices'), { previous: 'scenarios', next: 'video' });
  assert.deepEqual(phaseNeighbours(STAGES, 'video'), { previous: 'voices' });
});

test('the phases are numbered as the tabs show them: the idea is 1, the script 2 ... the video 6', () => {
  assert.deepEqual(STAGES.map((stage) => phaseNumberOf(STAGES, stage)), [2, 3, 4, 5, 6]);
});
