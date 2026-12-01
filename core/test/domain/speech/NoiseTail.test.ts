import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Audio } from '../../../src/domain/speech/Audio.ts';
import { withoutNoiseTail } from '../../../src/domain/speech/NoiseTail.ts';

const RATE = 24000;
const seconds = (value: number) => Math.round(value * RATE);

// Speech stand-in: a 200 Hz tone, loudness moving like syllables (never silent).
function speech(duration: number, level = 0.3): Float32Array {
  return Float32Array.from({ length: seconds(duration) }, (_, i) => level * (0.6 + 0.4 * Math.sin(i / 900)) * Math.sin((2 * Math.PI * 200 * i) / RATE));
}

const silence = (duration: number) => new Float32Array(seconds(duration));

// Deterministic noise (a small linear congruential generator).
function noise(duration: number, level: number): Float32Array {
  let state = 12345;
  return Float32Array.from({ length: seconds(duration) }, () => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return level * (state / 1073741824 - 1);
  });
}

function join(...parts: Float32Array[]): Audio {
  const all = new Float32Array(parts.reduce((sum, part) => sum + part.length, 0));
  parts.reduce((at, part) => (all.set(part, at), at + part.length), 0);
  return Audio.of(all, RATE);
}

test('speech + gap + burst: the gap and the burst go, the speech stays', () => {
  const voice = speech(1);
  const trimmed = withoutNoiseTail(join(voice, silence(0.12), noise(0.16, 0.7)));
  assert.ok(trimmed.samples().length >= voice.length);
  assert.ok(trimmed.samples().length <= voice.length + seconds(0.05));
  assert.deepEqual(trimmed.samples().slice(0, voice.length), voice);
  assert.equal(trimmed.rate(), RATE);
});

test('speech alone is unchanged', () => {
  const audio = join(speech(1));
  assert.deepEqual(withoutNoiseTail(audio).samples(), audio.samples());
});

test('speech ending with a silence and no burst is unchanged', () => {
  const audio = join(speech(1), silence(0.2));
  assert.deepEqual(withoutNoiseTail(audio).samples(), audio.samples());
});

test('a burst with no gap before it (speech-like) is unchanged', () => {
  const audio = join(speech(1), noise(0.16, 0.7));
  assert.deepEqual(withoutNoiseTail(audio).samples(), audio.samples());
});

test('a short quiet word after a pause is speech, not the burst: unchanged', () => {
  const audio = join(speech(1), silence(0.15), speech(0.2, 0.1));
  assert.deepEqual(withoutNoiseTail(audio).samples(), audio.samples());
});

test('a long final sound after the gap (over 0.3 s) is not the burst: unchanged', () => {
  const audio = join(speech(1), silence(0.12), noise(0.6, 0.7));
  assert.deepEqual(withoutNoiseTail(audio).samples(), audio.samples());
});

test('an empty buffer stays empty', () => {
  assert.equal(withoutNoiseTail(Audio.of(new Float32Array(0), RATE)).samples().length, 0);
});
