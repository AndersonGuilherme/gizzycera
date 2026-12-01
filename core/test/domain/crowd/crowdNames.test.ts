import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CROWD_MOOD_NAMES, CROWD_PRESET_NAMES } from '../../../src/domain/crowd/crowdNames.ts';
import { CROWD_MOODS, CROWD_PRESETS } from '../../../src/domain/crowd/CrowdPresets.ts';

test('every crowd preset and mood has a pt-BR and an en name', () => {
  assert.deepEqual(Object.keys(CROWD_PRESET_NAMES), [...CROWD_PRESETS]);
  assert.deepEqual(Object.keys(CROWD_MOOD_NAMES), [...CROWD_MOODS]);
  for (const names of [...Object.values(CROWD_PRESET_NAMES), ...Object.values(CROWD_MOOD_NAMES)]) {
    assert.ok(names['pt-BR'].length > 0 && names.en.length > 0);
  }
  assert.deepEqual(CROWD_PRESET_NAMES.festival, { 'pt-BR': 'festa ao ar livre', en: 'outdoor festival' });
  assert.deepEqual(CROWD_MOOD_NAMES.cheering, { 'pt-BR': 'festejando', en: 'cheering' });
});
