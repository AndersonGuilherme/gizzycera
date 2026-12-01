import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SOUND_RATE, synthesizedSound, synthesizedSounds } from '../../../src/domain/sound/SynthesizedSounds.ts';
import { SOUND_EFFECTS } from '../../../src/domain/script/Line.ts';

const BELLS = ['bell-near', 'bell-far', 'bell-prime', 'bell-sext'];
const FOLEY = ['plastic-crackle', 'laughter-offscreen', 'flame-blow', 'press-creak', 'air-whistle', 'door-knock'];
const MINUS_ONE_DB = 10 ** (-1 / 20);
const seconds = (samples: Float32Array) => samples.length / SOUND_RATE;
const peakOf = (samples: Float32Array) => samples.reduce((loudest, sample) => Math.max(loudest, Math.abs(sample)), 0);
const mean = (samples: Float32Array) => samples.reduce((sum, sample) => sum + sample, 0) / samples.length;

// How many times the sound starts again: 10 ms windows whose level jumps above a fifth of the peak after a quiet window.
function onsets(samples: Float32Array): number {
  const window = Math.round(0.01 * SOUND_RATE);
  const levels: number[] = [];
  for (let start = 0; start + window <= samples.length; start += window) levels.push(peakOf(samples.subarray(start, start + window)));
  const loud = peakOf(samples) * 0.35;
  return levels.reduce((count, level, index) => count + (level > loud && (levels[index - 1] ?? 0) < level * 0.6 && (levels[index - 2] ?? 0) < loud ? 1 : 0), 0);
}
// Share of the energy that is high-pitched: the sound's first difference against the sound itself.
const brightness = (samples: Float32Array) => samples.reduce((sum, sample, index) => sum + (sample - (samples[index - 1] ?? 0)) ** 2, 0) / samples.reduce((sum, sample) => sum + sample * sample, 0);

test('the bells and the foley sounds are script sound effects, and nothing else is missing', () => {
  for (const id of [...BELLS, ...FOLEY]) assert.ok((SOUND_EFFECTS as readonly string[]).includes(id), id);
  assert.deepEqual(Object.keys(synthesizedSounds()).sort(), [...SOUND_EFFECTS].sort());
});

test('each new sound is clean: peak at most −1 dBFS and audible, no DC offset, silent first and last sample', () => {
  for (const id of [...BELLS, ...FOLEY]) {
    const samples = synthesizedSound(id);
    assert.ok(peakOf(samples) <= MINUS_ONE_DB && peakOf(samples) > 0.5, `${id}: peak ${peakOf(samples)}`);
    assert.ok(Math.abs(mean(samples)) < 0.005, `${id}: DC ${mean(samples)}`);
    assert.ok(Math.abs(samples[0]!) < 0.01 && Math.abs(samples.at(-1)!) < 0.01, `${id}: ends ${samples[0]} ${samples.at(-1)}`);
    assert.ok(seconds(samples) >= 0.8 && seconds(samples) <= 5.5, `${id}: ${seconds(samples)} s`);
  }
});

test('the sounds are the same on every run', () => {
  for (const id of [...BELLS, ...FOLEY]) assert.deepEqual(synthesizedSound(id), synthesizedSounds()[id]);
});

test('the near bell rings about three seconds and the far one is darker', () => {
  assert.ok(seconds(synthesizedSound('bell-near')) >= 2.8 && seconds(synthesizedSound('bell-near')) <= 3.6);
  assert.ok(brightness(synthesizedSound('bell-far')) < brightness(synthesizedSound('bell-near')) * 0.8);
});

test('the dawn bell strikes twice, the noon bell three times and the knock three times', () => {
  assert.equal(onsets(synthesizedSound('bell-prime')), 2);
  assert.equal(onsets(synthesizedSound('bell-sext')), 3);
  assert.equal(onsets(synthesizedSound('door-knock')), 3);
});

test('the crackle comes in two short bursts with a gap between them', () => {
  const crackle = synthesizedSound('plastic-crackle');
  const gap = crackle.subarray(Math.round(0.4 * SOUND_RATE), Math.round(0.48 * SOUND_RATE));
  assert.ok(peakOf(gap) < peakOf(crackle) * 0.1, `gap peak ${peakOf(gap)}`);
});

test('the whistle is a narrow band near 1.8 kHz: its brightness matches that pitch', () => {
  const whistle = brightness(synthesizedSound('air-whistle'));
  assert.ok(whistle > 0.03 && whistle < 0.09, `brightness ${whistle}`);
});
