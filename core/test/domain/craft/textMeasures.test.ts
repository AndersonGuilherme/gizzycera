import { test } from 'node:test';
import assert from 'node:assert/strict';
import { median, mentions, sentenceLengths, share, spokenWords } from '../../../src/domain/craft/textMeasures.ts';
import { foreignLanguageOf } from '../../../src/domain/craft/foreignWords.ts';

test('spoken words leave out the beat brackets and lone punctuation', () => {
  assert.deepEqual(spokenWords('[Olha] só — o [bolo]!'), ['Olha', 'só', 'o', 'bolo!']);
});

test('a line splits into sentences at ., !, ? and …, each measured in words', () => {
  assert.deepEqual(sentenceLengths('Tá vindo. Tá vindo! Atchim?'), [2, 2, 1]);
  assert.deepEqual(sentenceLengths('Muuuito alto'), [2]);
  assert.deepEqual(sentenceLengths('Eu acho que a gen-'), [5]);
  assert.deepEqual(sentenceLengths(''), []);
});

test('the median and the share of values up to a limit', () => {
  assert.equal(median([1, 9, 4]), 4);
  assert.equal(median([2, 4, 6, 8]), 5);
  assert.equal(median([]), 0);
  assert.equal(share([1, 4, 5, 9], 4), 0.5);
  assert.equal(share([], 4), 0);
});

test('a name is mentioned as a whole word, ignoring case and accents', () => {
  assert.equal(mentions('Bom dia, andy!', 'Andy'), true);
  assert.equal(mentions('Oi, Estela.', 'Stella'), false);
  assert.equal(mentions('Pronto, NÍNI.', 'Nini'), true);
  assert.equal(mentions('Andyzinho chegou', 'Andy'), false);
});

test('a line in another language is told by its marker words; pt-BR words that look foreign do not count', () => {
  assert.equal(foreignLanguageOf('Chi è lei?', 'pt-BR'), 'it');
  assert.equal(foreignLanguageOf('Pax vobis.', 'pt-BR'), 'la');
  assert.equal(foreignLanguageOf('What is this?', 'pt-BR'), 'en');
  assert.equal(foreignLanguageOf('Meu Deus, eu sei que não vale!', 'pt-BR'), undefined);
  assert.equal(foreignLanguageOf('Eu sou o Colino e faço entregas.', 'pt-BR'), undefined);
  assert.equal(foreignLanguageOf('Obrigado, você é demais!', 'en'), 'pt-BR');
  assert.equal(foreignLanguageOf('Thank you, this is great.', 'en'), undefined);
});
