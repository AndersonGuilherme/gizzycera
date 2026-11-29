import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Audio } from '../../../src/domain/speech/Audio.ts';
import { cappedSilences, SILENCE_CAP } from '../../../src/domain/speech/SpeechRate.ts';
import { isStillSlow, MAX_SPEEDUP, paced } from '../../../src/domain/speech/PaceCorrection.ts';

const RATE = 1000;
const TARGET = 2.2;
// Voice (a 0.5 sine) and silences, in milliseconds: [voice, gap, voice, gap, voice...].
function speech(parts: readonly number[]): Audio {
  const samples = parts.flatMap((length, index) => Array.from({ length }, (_value, at) => (index % 2 === 0 ? 0.5 * Math.sin(at) : 0)));
  return Audio.of(Float32Array.from(samples), RATE);
}
const words = (count: number): string => Array.from({ length: count }, (_value, at) => `w${at}`).join(' ');

test('a very slow line is sped up only to the limit and is still slow', () => {
  const result = paced(speech([3000]), words(4), TARGET); // 1.33 words per second
  assert.equal(result.factor, MAX_SPEEDUP);
  assert.equal(isStillSlow(result, TARGET), true);
});

test('a slightly slow line is sped up to the target', () => {
  const audio = speech([10000]); // 19 words: 1.9 words per second
  const result = paced(audio, words(19), TARGET);
  assert.equal(result.factor, 1.16);
  assert.ok(Math.abs(result.audio.samples().length / audio.samples().length - 1 / 1.16) < 0.02);
  assert.equal(isStillSlow(result, TARGET), false);
});

test('a line already fast enough keeps its speed, with the silences capped', () => {
  const audio = speech([1000, 600, 1000]); // 5 words over 2 s spoken: 2.5 words per second
  const result = paced(audio, words(5), TARGET);
  assert.equal(result.factor, 1);
  assert.deepEqual(result.audio.samples(), cappedSilences(audio, SILENCE_CAP).samples());
});

test('a line too short to measure is not sped up, but its silences are capped', () => {
  const result = paced(speech([300, 900, 300]), 'Psiu!', TARGET);
  assert.equal(result.factor, 1);
  assert.equal(result.wordsPerSecond, undefined);
  assert.equal(result.audio.samples().length, 300 + 400 + 300);
  assert.equal(isStillSlow(result, TARGET), false);
});
