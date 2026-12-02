import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resumeStep } from '../../src/renderer/state/wizardStep.ts';

// One entry per panel: true when it is required and not done yet (it blocks the way on).
const NOTHING_BLOCKS = [false, false, false, false, false, false];

test('the wizard resumes at the saved step (the bug: it always started again at step 1)', () => {
  assert.equal(resumeStep(4, NOTHING_BLOCKS), 4);
  assert.equal(resumeStep(0, NOTHING_BLOCKS), 0);
});

test('a saved step past the last panel opens the last one', () => {
  assert.equal(resumeStep(9, NOTHING_BLOCKS), 5);
});

test('never past a required step not done (the projects folder of a folder that was deleted)', () => {
  assert.equal(resumeStep(4, [false, true, false, false, false, false]), 1);
});

test('no panels: step 0', () => {
  assert.equal(resumeStep(3, []), 0);
});
