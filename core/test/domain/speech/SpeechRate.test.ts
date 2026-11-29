import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Audio } from '../../../src/domain/speech/Audio.ts';
import { cappedSilences, spokenSeconds, wordsPerSpokenSecond } from '../../../src/domain/speech/SpeechRate.ts';

const RATE = 1000;
// Voice (a 0.5 sine) and silences, in milliseconds: [voice, gap, voice, gap, voice...].
function speech(parts: readonly number[]): Audio {
  const samples = parts.flatMap((length, index) => Array.from({ length }, (_value, at) => (index % 2 === 0 ? 0.5 * Math.sin(at) : 0)));
  return Audio.of(Float32Array.from(samples), RATE);
}

test('spoken time skips the ends and gaps over 0.25 s, keeps shorter gaps', () => {
  const audio = speech([0, 200, 1000, 500, 1000, 100, 500, 300]); // leading/trailing silence, a 0.5 s and a 0.1 s gap
  assert.ok(Math.abs(spokenSeconds(audio) - 2.6) < 0.03);
});

test('words per spoken second', () => {
  assert.ok(Math.abs(wordsPerSpokenSecond('um dois tres quatro', speech([1000, 500, 1000]))! - 2) < 0.05);
});

test('too short or too few words: no measure', () => {
  assert.equal(wordsPerSpokenSecond('Psiu!', speech([400])), undefined);
  assert.equal(wordsPerSpokenSecond('um dois tres', speech([500])), undefined);
});

test('silences longer than the cap shrink to it; shorter ones and the voice stay', () => {
  const capped = cappedSilences(speech([300, 900, 300, 200, 300]), 0.4);
  assert.equal(capped.samples().length, 300 + 400 + 300 + 200 + 300);
});

test('all silence stays as it is', () => {
  const silent = Audio.of(new Float32Array(500), 1000);
  assert.equal(cappedSilences(silent, 0.4).samples().length, 500);
});

test('silences at the ends stay as they are while an internal one is capped', () => {
  const capped = cappedSilences(speech([0, 700, 300, 900, 300, 800]), 0.4);
  assert.equal(capped.samples().length, 700 + 300 + 400 + 300 + 800);
});

test('a gap of exactly 0.25 s counts as spoken time, a 0.3 s gap does not', () => {
  assert.ok(Math.abs(spokenSeconds(speech([500, 250, 500])) - 1.25) < 0.001);
  assert.ok(Math.abs(spokenSeconds(speech([500, 300, 500])) - 1.0) < 0.001);
});
