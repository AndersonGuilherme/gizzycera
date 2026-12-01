import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sceneSchema } from '../../../src/infrastructure/schema/sceneSchema.ts';
import { lineSchema } from '../../../src/infrastructure/schema/scriptSchema.ts';

const scenario = (extra: object) => sceneSchema.safeParse({ type: 'scenario', background: { vector: 'field' }, characters: [], ...extra });
const beat = (changes: object) => lineSchema.safeParse({ id: '01', chapter: 1, speaker: 'nina', text: '[Oi].', beats: [changes] });

test('a scenario takes a crowd: a preset, an optional density 0–1, seed and mood', () => {
  assert.equal(scenario({ crowd: { preset: 'audience', density: 0.8 } }).success, true);
  assert.equal(scenario({ crowd: { preset: 'festival', mood: 'sad', seed: 'pipas' } }).success, true);
  assert.equal(scenario({ crowd: { preset: 'festival', mood: 'cheering', density: 0 } }).success, true);
});

test('an unknown preset or mood, a density out of 0–1 or an unknown crowd field is rejected', () => {
  assert.equal(scenario({ crowd: { preset: 'stadium' } }).success, false);
  assert.equal(scenario({ crowd: { preset: 'festival', density: 2 } }).success, false);
  assert.equal(scenario({ crowd: { preset: 'festival', mood: 'angry' } }).success, false);
  assert.equal(scenario({ crowd: { preset: 'festival', names: ['Ana'] } }).success, false);
  assert.equal(scenario({ crowd: { density: 0.5 } }).success, false);
});

test('a beat may change the crowd (its mood mid-scene); a wrong crowd in a beat is rejected', () => {
  assert.equal(beat({ crowd: { preset: 'festival', mood: 'cheering' } }).success, true);
  assert.equal(beat({ crowd: { preset: 'festival', mood: 'angry' } }).success, false);
});

test('a beat may give only the crowd fields that change (its mood); each one is still checked', () => {
  assert.equal(beat({ crowd: { mood: 'cheering' } }).success, true);
  assert.equal(beat({ crowd: { density: 0.9 } }).success, true);
  assert.equal(beat({ crowd: { mood: 'angry' } }).success, false);
  assert.equal(beat({ crowd: { names: ['Ana'] } }).success, false);
  assert.equal(scenario({ crowd: { mood: 'sad' } }).success, false, 'a scene still needs its preset');
});
