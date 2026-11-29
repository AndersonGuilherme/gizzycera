import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Audio } from '../../../src/domain/speech/Audio.ts';
import { stretched } from '../../../src/domain/speech/TimeStretch.ts';

const sine = (hz: number, seconds: number, rate = 24000) =>
  Audio.of(Float32Array.from({ length: seconds * rate }, (_v, i) => 0.5 * Math.sin((2 * Math.PI * hz * i) / rate)), rate);
const zeroCrossingsPerSecond = (audio: Audio) => {
  const samples = audio.samples();
  const crossings = samples.reduce((count, sample, at) => (at > 0 && Math.sign(sample) !== Math.sign(samples[at - 1]) ? count + 1 : count), 0);
  return crossings / audio.duration().value();
};
const peak = (audio: Audio) => audio.samples().reduce((larger, sample) => Math.max(larger, Math.abs(sample)), 0);

test('1.25× makes it 20% shorter', () => {
  assert.ok(Math.abs(stretched(sine(200, 2), 1.25).duration().value() - 1.6) < 0.02);
});

test('the pitch stays: same zero crossings per second', () => {
  const ratio = zeroCrossingsPerSecond(stretched(sine(200, 2), 1.25)) / zeroCrossingsPerSecond(sine(200, 2));
  assert.ok(Math.abs(ratio - 1) < 0.03, `ratio ${ratio}`);
});

test('speed 1 is the same audio', () => {
  const audio = sine(200, 1);
  assert.equal(stretched(audio, 1), audio);
});

test('audio shorter than two frames is unchanged', () => {
  const tiny = sine(200, 0.04);
  assert.equal(stretched(tiny, 1.25).samples().length, tiny.samples().length);
});

test('no clipping: peak stays within the input peak + 5%', () => {
  const result = peak(stretched(sine(200, 2), 1.25));
  assert.ok(result <= 0.525, `peak ${result}`);
});
