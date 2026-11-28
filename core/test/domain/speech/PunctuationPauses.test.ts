import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Audio } from '../../../src/domain/speech/Audio.ts';
import { innerPauses, withPunctuationPauses } from '../../../src/domain/speech/PunctuationPauses.ts';

const RATE = 1000;
// Voice (a 0.5 sine) and silences, in milliseconds: [voice, gap, voice, gap, voice...].
function speech(parts: readonly number[]): Audio {
  const samples = parts.flatMap((length, index) => Array.from({ length }, (_value, at) => (index % 2 === 0 ? 0.5 * Math.sin(at) : 0)));
  return Audio.of(Float32Array.from(samples), RATE);
}
const seconds = (audio: Audio) => audio.samples().length / RATE;

test('the inner pauses follow the line pause: a sentence end 0.8 of it, a comma 0.4', () => {
  assert.deepEqual(innerPauses(0.5), { sentence: 0.4, comma: 0.2 });
});

test('the longest gaps become the sentence ends, the next ones the commas, each stretched to at least its pause', () => {
  // "Psiu! O meu espirro, sabe, é forte." → 1 sentence end and 2 commas inside; gaps of 150, 90 and 100 ms.
  const audio = speech([300, 150, 300, 90, 300, 100, 300]);
  const paused = withPunctuationPauses(audio, 'Psiu! O meu espirro, sabe, é forte.', { sentence: 0.4, comma: 0.2 });
  assert.equal(seconds(paused), 1.2 + 0.4 + 0.2 + 0.2);
});

test('a gap already longer is kept; gaps beyond the punctuation count and gaps under 80 ms (consonants) are not touched', () => {
  const audio = speech([300, 600, 300, 60, 300, 120, 300]);
  const paused = withPunctuationPauses(audio, 'Zero? Mas eu passei a semana inteira.', { sentence: 0.4, comma: 0.2 });
  assert.equal(seconds(paused), seconds(audio));
});

test('no punctuation inside the line: the audio is the same', () => {
  const audio = speech([300, 200, 300]);
  assert.equal(withPunctuationPauses(audio, 'Amanhã você brinca com a gente de novo?', { sentence: 0.4, comma: 0.2 }), audio);
});
