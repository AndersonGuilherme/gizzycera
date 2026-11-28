import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Audio } from '../../../src/domain/speech/Audio.ts';
import { pitchTrack } from '../../../src/domain/speech/Pitch.ts';
import { shiftedPitch } from '../../../src/domain/speech/PitchShift.ts';

const RATE = 24000;
// A voice-like tone: 180 Hz with two harmonics, 1 s.
const tone = Audio.of(Float32Array.from({ length: RATE }, (_value, at) => {
  const phase = (2 * Math.PI * 180 * at) / RATE;
  return 0.4 * Math.sin(phase) + 0.2 * Math.sin(2 * phase) + 0.1 * Math.sin(3 * phase);
}), RATE);
const median = (audio: Audio) => {
  const pitches = pitchTrack(audio.samples(), audio.rate()).filter((pitch): pitch is number => pitch !== null).sort((a, b) => a - b);
  return pitches[Math.floor(pitches.length / 2)];
};

test('+3 semitones raises the pitch by about 19% and keeps the duration', () => {
  const raised = shiftedPitch(tone, 3);
  assert.equal(raised.samples().length, tone.samples().length);
  const ratio = median(raised) / median(tone);
  assert.ok(Math.abs(ratio - 2 ** (3 / 12)) < 0.05, `ratio ${ratio}`); // within about half a semitone
});

test('0 semitones is the same audio; a negative shift lowers it', () => {
  assert.equal(shiftedPitch(tone, 0), tone);
  assert.ok(median(shiftedPitch(tone, -3)) < median(tone) * 0.9);
});
