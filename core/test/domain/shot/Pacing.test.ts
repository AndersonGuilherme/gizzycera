import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PACINGS, PACE_PRESETS, pacingOf, presetOf } from '../../../src/domain/shot/Pacing.ts';
import { MOTION_MODES } from '../../../src/domain/camera/MotionMode.ts';

test('the default pacing follows the audience, and calm without one', () => {
  assert.equal(pacingOf(undefined, undefined), 'calm');
  assert.equal(pacingOf(undefined, 'general'), 'tv');
  assert.equal(pacingOf(undefined, 'kids'), 'lively');
});

test('a declared pacing wins over the audience', () => {
  assert.equal(pacingOf('calm', 'general'), 'calm');
  assert.equal(pacingOf('tv', 'kids'), 'tv');
});

test('presets carry the pinned seconds for each pacing and motion', () => {
  assert.deepEqual(presetOf('tv', 'standard'), { target: 2.5, min: 1.2, max: 4 });
  assert.deepEqual(presetOf('tv', 'gentle'), { target: 4, min: 2.5, max: 6 });
  assert.deepEqual(presetOf('lively', 'standard'), { target: 4, min: 2, max: 6 });
  assert.deepEqual(presetOf('lively', 'gentle'), { target: 6, min: 3.5, max: 9 });
});

test('calm has no automatic cuts in any motion mode', () => {
  for (const motion of MOTION_MODES) assert.equal(presetOf('calm', motion), undefined);
});

const presets = PACINGS.flatMap((pacing) => MOTION_MODES.map((motion) => ({ name: `${pacing}/${motion}`, preset: PACE_PRESETS[pacing][motion] })));

test('every preset keeps min < target < max and min of at least 1.2 s', () => {
  for (const { name, preset } of presets.filter(({ preset }) => preset)) {
    assert.ok(preset!.min < preset!.target && preset!.target < preset!.max, name);
    assert.ok(preset!.min >= 1.2, name);
  }
});
