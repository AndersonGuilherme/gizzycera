import { test } from 'node:test';
import assert from 'node:assert/strict';
import { speechCoverage } from '../../../src/domain/speech/SpeechCoverage.ts';

test('a take that says the whole line is complete, even with a word or two misheard', () => {
  assert.equal(speechCoverage('Psiu! O meu espirro é tão forte que derruba tudo.', 'Psssso! O meu espiro é tão forte que derruba tudo!').complete, true);
});

test('the rest of the line swallowed after a one-word first sentence: incomplete, with the missing words', () => {
  const coverage = speechCoverage('Psiu! O meu espirro é tão forte que derruba tudo.', 'Psiu!');
  assert.equal(coverage.complete, false);
  assert.deepEqual(coverage.missing.slice(0, 3), ['o', 'meu', 'espirro']);
});

test('a dropped tail (the address at the end) is incomplete; a close spelling of the last word still counts', () => {
  assert.equal(speechCoverage('O código completo está no site gizzycera.com', 'O código completo está no site').complete, false);
  assert.equal(speechCoverage('O código completo está no site gizzycera.com', 'O código completo está no site Gizzy Sera.com').complete, true);
  assert.equal(speechCoverage('Fôfo, e se esse espirro for um superpoder?', 'Fofo, e se esse espirro for um super poder?').complete, true);
});

test('a quarter of the words heard wrong is a take to redo (the voice slurred them), two in ten is not', () => {
  assert.equal(speechCoverage('Fôfo, e se esse espirro for um superpoder?', 'Pofo, e se esse espiro for um superpoder?').complete, false);
  assert.equal(speechCoverage('Uma vez, ele espirrou na feira, e as frutas voaram longe!', 'Uma vez, eu espirrou na feira e as frutas voaram longe.').complete, true);
});

test('lines under 3 words (an interjection, a sneeze) are never judged: Whisper hears them too loosely', () => {
  assert.equal(speechCoverage('ATCHIIIM!', 'ACHAIN!').complete, true);
  assert.equal(speechCoverage('Ai, ai!', '').complete, true);
});

test('a Whisper hallucination (one letter repeated on and on, heard on a long "Psiu!") is not judged', () => {
  assert.equal(speechCoverage('Psiu! O meu espirro é tão forte que derruba tudo.', `Ps${'s'.repeat(80)}`).complete, true);
  assert.equal(speechCoverage('Então como uma consulta de frete disparou três mil e-mails?', `Então como uma consulta de frete disparou 3 mil${' e'.repeat(40)}`).complete, true);
});

test('a stretched word ("Ventooo! Muuuito vento!") counts as said when Whisper writes it plainly', () => {
  assert.equal(speechCoverage('Ventooo! Muuuito vento! É o recorde da festa!', 'Vento! Muito vento! É o recorde da festa!').complete, true);
});
