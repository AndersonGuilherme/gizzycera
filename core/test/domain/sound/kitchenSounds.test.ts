import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SOUND_RATE, synthesizedSound, synthesizedSounds } from '../../../src/domain/sound/SynthesizedSounds.ts';
import { SOUND_EFFECTS } from '../../../src/domain/script/Line.ts';

const KITCHEN = [
  'table-knock', 'click-fit', 'roll-small', 'creak-soft', 'slide-whistle',
  'water-wash', 'splash-small', 'splash-tiny', 'splash-big', 'plop-soft', 'plop-tiny', 'cream-plop', 'drip',
];
const MINUS_ONE_DB = 10 ** (-1 / 20);
const seconds = (samples: Float32Array) => samples.length / SOUND_RATE;
const peakOf = (samples: Float32Array) => samples.reduce((loudest, sample) => Math.max(loudest, Math.abs(sample)), 0);
const mean = (samples: Float32Array) => samples.reduce((sum, sample) => sum + sample, 0) / samples.length;
// Share of the energy that is high-pitched: the sound's first difference against the sound itself.
const brightness = (samples: Float32Array) => samples.reduce((sum, sample, index) => sum + (sample - (samples[index - 1] ?? 0)) ** 2, 0) / samples.reduce((sum, sample) => sum + sample * sample, 0);

// How many times the sound starts again: 10 ms windows whose level jumps above a third of the peak after a quiet window.
function onsets(samples: Float32Array): number {
  const window = Math.round(0.01 * SOUND_RATE);
  const levels: number[] = [];
  for (let start = 0; start + window <= samples.length; start += window) levels.push(peakOf(samples.subarray(start, start + window)));
  const loud = peakOf(samples) * 0.35;
  return levels.reduce((count, level, index) => count + (level > loud && (levels[index - 1] ?? 0) < level * 0.6 && (levels[index - 2] ?? 0) < loud ? 1 : 0), 0);
}

test('the play bakery sounds are script sound effects', () => {
  for (const id of KITCHEN) assert.ok((SOUND_EFFECTS as readonly string[]).includes(id), id);
  assert.deepEqual(Object.keys(synthesizedSounds()).sort(), [...SOUND_EFFECTS].sort());
});

test('each play bakery sound is clean and short: peak at most −1 dBFS and audible, no DC offset, silent ends, under 1.5 s', () => {
  for (const id of KITCHEN) {
    const samples = synthesizedSound(id);
    assert.ok(peakOf(samples) <= MINUS_ONE_DB && peakOf(samples) > 0.5, `${id}: peak ${peakOf(samples)}`);
    assert.ok(Math.abs(mean(samples)) < 0.005, `${id}: DC ${mean(samples)}`);
    assert.ok(Math.abs(samples[0]!) < 0.01 && Math.abs(samples.at(-1)!) < 0.01, `${id}: ends ${samples[0]} ${samples.at(-1)}`);
    assert.ok(seconds(samples) >= 0.3 && seconds(samples) <= 1.5, `${id}: ${seconds(samples)} s`);
  }
});

test('the play bakery sounds are the same on every run', () => {
  for (const id of KITCHEN) assert.deepEqual(synthesizedSound(id), synthesizedSounds()[id]);
});

test('the table knocks twice, toc-toc', () => {
  assert.equal(onsets(synthesizedSound('table-knock')), 2);
});

test('a big splash lasts longer than a small one, and a small one longer than a tiny one', () => {
  const [tiny, small, big] = ['splash-tiny', 'splash-small', 'splash-big'].map((id) => seconds(synthesizedSound(id)));
  assert.ok(tiny! < small! && small! < big!);
});

test('the slide whistle goes down: its first half is brighter than its second', () => {
  const whistle = synthesizedSound('slide-whistle');
  const half = Math.floor(whistle.length / 2);
  assert.ok(brightness(whistle.subarray(0, half)) > brightness(whistle.subarray(half)) * 1.5);
});

test('a soggy plop is dark and the drip is bright', () => {
  assert.ok(brightness(synthesizedSound('plop-soft')) < brightness(synthesizedSound('drip')) * 0.3);
});
