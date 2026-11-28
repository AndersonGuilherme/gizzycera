import { test } from 'node:test';
import assert from 'node:assert/strict';
import { numberInWords, spokenForm } from '../../../src/domain/speech/SpokenForm.ts';
import { Language } from '../../../src/domain/values/Language.ts';

const pt = (text: string) => spokenForm(text, Language.PORTUGUESE);

test('pt-BR numbers in words: units, tens, hundreds, thousands and millions', () => {
  const cases: Array<[number, string]> = [
    [0, 'zero'], [3, 'três'], [16, 'dezesseis'], [21, 'vinte e um'], [100, 'cem'], [101, 'cento e um'], [210, 'duzentos e dez'],
    [1000, 'mil'], [1001, 'mil e um'], [1200, 'mil e duzentos'], [1250, 'mil duzentos e cinquenta'], [3000, 'três mil'],
    [4521, 'quatro mil quinhentos e vinte e um'], [1_000_000, 'um milhão'], [2_500_000, 'dois milhões e quinhentos mil'],
    [12_345_678, 'doze milhões trezentos e quarenta e cinco mil seiscentos e setenta e oito'],
  ];
  for (const [value, words] of cases) assert.equal(numberInWords(value), words, String(value));
});

test('pt-BR: digits, money, decimals and percentages are said in words', () => {
  assert.equal(pt('O pedido 4521 custou R$ 39,90 e chegou em 3 dias.'), 'O pedido quatro mil quinhentos e vinte e um custou trinta e nove reais e noventa centavos e chegou em três dias.');
  assert.equal(pt('Custa R$ 1,00 ou R$ 2.500'), 'Custa um real ou dois mil e quinhentos reais');
  assert.equal(pt('Subiu 15% em 2,5 anos'), 'Subiu quinze por cento em dois vírgula cinco anos');
  assert.equal(pt('São 3.000 clientes'), 'São três mil clientes');
});

test('pt-BR: a web address is said with "ponto"; the rest of the text is untouched', () => {
  assert.equal(pt('O código está no site gizzycera.com'), 'O código está no site gizzycera ponto com');
  assert.equal(pt('Acesse www.exemplo.com.br agora.'), 'Acesse www ponto exemplo ponto com ponto br agora.');
  assert.equal(pt('Fim. Começo, meio e fim.'), 'Fim. Começo, meio e fim.');
});

test('other languages are left as written (the voices read their numbers)', () => {
  assert.equal(spokenForm('It costs $3 at gizzycera.com', Language.ENGLISH), 'It costs $3 at gizzycera.com');
});

test('pt-BR: times, ordinals and negative numbers are said as people say them; a number inside a word is untouched', () => {
  assert.equal(pt('A aula começa às 10h30 e acaba às 1h05.'), 'A aula começa às dez e trinta e acaba às uma e cinco.');
  assert.equal(pt('Chegou às 2h.'), 'Chegou às duas horas.');
  assert.equal(pt('Ficou em 1º lugar na 2ª vez e no 21º ano.'), 'Ficou em primeiro lugar na segunda vez e no vigésimo primeiro ano.');
  assert.equal(pt('Fez -5 graus, de 10-20 dias.'), 'Fez menos cinco graus, de dez-vinte dias.');
  assert.equal(pt('A versão v2.0 toca mp3 e H264.'), 'A versão v2.0 toca mp3 e H264.');
});
