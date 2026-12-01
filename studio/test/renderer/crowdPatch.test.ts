import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crowdPatch } from '../../src/renderer/editor/crowdPatch.ts';

test('choosing a preset adds the crowd; "none" removes it from the scene', () => {
  assert.deepEqual(crowdPatch(undefined, { preset: 'festival' }), { crowd: { preset: 'festival' } });
  assert.deepEqual(crowdPatch({ preset: 'festival', mood: 'sad', density: 0.8 }, { preset: undefined }), { crowd: undefined });
});

test('another preset keeps the density, the seed and the mood', () => {
  assert.deepEqual(crowdPatch({ preset: 'street', density: 0.4, seed: 'feira', mood: 'sad' }, { preset: 'festival' }), {
    crowd: { preset: 'festival', density: 0.4, seed: 'feira', mood: 'sad' },
  });
});

test('the mood is written, and leaving it unset removes the key', () => {
  assert.deepEqual(crowdPatch({ preset: 'festival' }, { mood: 'cheering' }), { crowd: { preset: 'festival', mood: 'cheering' } });
  assert.deepEqual(crowdPatch({ preset: 'festival', mood: 'sad' }, { mood: undefined }), { crowd: { preset: 'festival' } });
});

test('the density is kept within 0–1 and rounded to tenths', () => {
  assert.deepEqual(crowdPatch({ preset: 'festival' }, { density: 0.8 }), { crowd: { preset: 'festival', density: 0.8 } });
  assert.deepEqual(crowdPatch({ preset: 'festival' }, { density: 1.7 }), { crowd: { preset: 'festival', density: 1 } });
  assert.deepEqual(crowdPatch({ preset: 'festival' }, { density: 0.333 }), { crowd: { preset: 'festival', density: 0.3 } });
});

test('a mood or a density without a crowd changes nothing', () => {
  assert.deepEqual(crowdPatch(undefined, { mood: 'sad' }), { crowd: undefined });
  assert.deepEqual(crowdPatch('odd', { density: 0.5 }), { crowd: undefined });
});
