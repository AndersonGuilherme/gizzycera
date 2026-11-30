import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SOUND_RATE, synthesizedSounds } from '../../../src/domain/sound/SynthesizedSounds.ts';
import { SOUND_EFFECTS } from '../../../src/domain/script/Line.ts';

const COMEDY = ['boing', 'coin', 'notify', 'gong', 'rimshot', 'drumroll'];
// −3 dBFS as a fraction of full scale.
const PEAK = 10 ** (-3 / 20);

test('the seven motor sounds keep the motor durations, and there is one sound per script effect', () => {
  const sounds = synthesizedSounds();
  const motor = { pop: 0.18, whoosh: 0.4, ding: 0.6, dings: 2.6, error: 0.55, success: 0.7, tick: 0.08 };
  const seconds = Object.fromEntries(Object.keys(motor).map((name) => [name, sounds[name]!.length / SOUND_RATE]));
  assert.deepEqual(seconds, motor);
  assert.deepEqual(Object.keys(sounds).sort(), [...SOUND_EFFECTS].sort());
});

test('the comedy sounds last at most 2 s, peak at or under −3 dBFS and are not silent', () => {
  const sounds = synthesizedSounds();
  for (const name of COMEDY) {
    const samples = sounds[name]!;
    const peak = samples.reduce((loudest, sample) => Math.max(loudest, Math.abs(sample)), 0);
    assert.ok(samples.length > 0 && samples.length <= 2 * SOUND_RATE, `${name}: ${samples.length / SOUND_RATE} s`);
    assert.ok(peak <= PEAK && peak > 0.5, `${name}: peak ${peak}`);
  }
});

test('the sounds are the same on every run (fixed noise seed)', () => {
  assert.deepEqual(synthesizedSounds().whoosh, synthesizedSounds().whoosh);
  assert.deepEqual(synthesizedSounds().drumroll, synthesizedSounds().drumroll);
});
