import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SOUND_RATE, synthesizedSound, synthesizedSounds } from '../../../src/domain/sound/SynthesizedSounds.ts';
import { SOUND_EFFECTS } from '../../../src/domain/script/Line.ts';

const SNEEZES = ['sneeze-tiny', 'sneeze-small', 'sneeze-big'];
const KITE_NOTES = [...Array(12).keys()].map((index) => `kite-note-${index + 1}`);
const PEAK = 10 ** (-3 / 20);
const seconds = (samples: Float32Array) => samples.length / SOUND_RATE;
const peakOf = (samples: Float32Array) => samples.reduce((loudest, sample) => Math.max(loudest, Math.abs(sample)), 0);
const energy = (samples: Float32Array) => samples.reduce((sum, sample) => sum + sample * sample, 0);

test('the sneezes, the twelve kite notes and the gust are script sound effects', () => {
  for (const id of [...SNEEZES, ...KITE_NOTES, 'whoosh-gust']) assert.ok((SOUND_EFFECTS as readonly string[]).includes(id), id);
});

test('each sneeze lasts 0.4 to 1.2 s, peaks at −3 dBFS, and the bigger the sneeze, the longer and the louder', () => {
  const sounds = SNEEZES.map((id) => synthesizedSound(id));
  sounds.forEach((samples, index) => {
    assert.ok(seconds(samples) >= 0.4 && seconds(samples) <= 1.2, `${SNEEZES[index]}: ${seconds(samples)} s`);
    assert.ok(peakOf(samples) <= PEAK && peakOf(samples) > 0.5, `${SNEEZES[index]}: peak ${peakOf(samples)}`);
  });
  assert.ok(seconds(sounds[0]!) < seconds(sounds[1]!) && seconds(sounds[1]!) < seconds(sounds[2]!));
  assert.ok(energy(sounds[0]!) < energy(sounds[1]!) && energy(sounds[1]!) < energy(sounds[2]!), 'the bigger, the more sound it carries');
});

// The pitch of the ringing note: the zero crossings of its middle, counted.
function pitchOf(samples: Float32Array): number {
  const middle = samples.subarray(Math.round(0.12 * SOUND_RATE), Math.round(0.3 * SOUND_RATE));
  const crossings = middle.reduce((count, sample, index) => count + (index > 0 && middle[index - 1]! < 0 && sample >= 0 ? 1 : 0), 0);
  return crossings / (middle.length / SOUND_RATE);
}

test('the kite notes rise one by one, each a short soft note', () => {
  const pitches = KITE_NOTES.map((id) => pitchOf(synthesizedSound(id)));
  pitches.slice(1).forEach((pitch, index) => assert.ok(pitch > pitches[index]!, `${KITE_NOTES[index + 1]}: ${pitch} Hz after ${pitches[index]} Hz`));
  for (const id of KITE_NOTES) assert.ok(seconds(synthesizedSound(id)) <= 0.8, id);
});

test('the gust is gentle and slow: over a second, rising and falling without a hard attack', () => {
  const gust = synthesizedSound('whoosh-gust');
  assert.ok(seconds(gust) >= 1 && seconds(gust) <= 2.5, `${seconds(gust)} s`);
  const opening = gust.subarray(0, Math.round(0.05 * SOUND_RATE));
  assert.ok(peakOf(opening) < 0.2, `no hard attack: ${peakOf(opening)}`);
});

test('one sound alone is the same as in the whole set', () => {
  assert.deepEqual(synthesizedSound('sneeze-big'), synthesizedSounds()['sneeze-big']);
  assert.throws(() => synthesizedSound('nope'), /nope/);
});
