import { test } from 'node:test';
import assert from 'node:assert/strict';
import { casedWord, captionCaseOf } from '../../../src/domain/caption/CaptionCase.ts';

test('upper case turns an ordinary word into capitals, punctuation and accents included', () => {
  assert.equal(casedWord('cupom', 'upper'), 'CUPOM');
  assert.equal(casedWord('Olá,', 'upper'), 'OLÁ,');
  assert.equal(casedWord('Gizzycera', 'upper'), 'GIZZYCERA');
});
test('upper case keeps a mixed-case brand and a dotted name (a URL) as written', () => {
  assert.equal(casedWord('iPhone', 'upper'), 'iPhone');
  assert.equal(casedWord('YouTube', 'upper'), 'YouTube');
  assert.equal(casedWord('gizzycera.com', 'upper'), 'gizzycera.com');
  assert.equal(casedWord('gizzycera.com/aulas.', 'upper'), 'gizzycera.com/aulas.');
});
test('a word ending a sentence with a dot is not a dotted name', () => {
  assert.equal(casedWord('caro.', 'upper'), 'CARO.');
  assert.equal(casedWord('caro...', 'upper'), 'CARO...');
});
test('as written keeps every word as the script has it', () => {
  assert.equal(casedWord('GizMo', 'asWritten'), 'GizMo');
  assert.equal(casedWord('cupom', 'asWritten'), 'cupom');
});
test('without a declared case, captions are upper case', () => {
  assert.equal(captionCaseOf(), 'upper');
  assert.equal(captionCaseOf('asWritten'), 'asWritten');
});
test('upper case keeps a plural of capitals (APIs, URLs) and an address with a protocol as written', () => {
  assert.equal(casedWord('APIs', 'upper'), 'APIs');
  assert.equal(casedWord('URLs,', 'upper'), 'URLs,');
  assert.equal(casedWord('https://gizzycera', 'upper'), 'https://gizzycera');
});
test('a slash alone is not an address: "e/ou" and "km/h" go to capitals', () => {
  assert.equal(casedWord('e/ou', 'upper'), 'E/OU');
  assert.equal(casedWord('km/h', 'upper'), 'KM/H');
});
