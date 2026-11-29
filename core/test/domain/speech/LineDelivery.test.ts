import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deliveryStyle, deliveryPace } from '../../../src/domain/speech/LineDelivery.ts';
import { Language } from '../../../src/domain/values/Language.ts';

const line = (text: string, more: { expression?: string; pose?: string } = {}) =>
  ({ text: () => text, expression: () => more.expression, pose: () => more.pose }) as never;
const fofo = { style: 'Fale em português do Brasil, com voz doce e tímida', personality: 'monstrinho tímido' };

test('the style of a line: the character style plus what the line asks (expression, pose, punctuation)', () => {
  assert.equal(deliveryStyle(line('Zero? Mas eu passei a semana inteira!', { expression: 'surprised' }), fofo, Language.PORTUGUESE),
    'Fale em português do Brasil, com voz doce e tímida. Nesta fala: com surpresa, com ênfase.');
  assert.equal(deliveryStyle(line('Psiu! O meu espirro derruba tudo.', { pose: 'hands-on-mouth', expression: 'worried' }), fofo, Language.PORTUGUESE),
    'Fale em português do Brasil, com voz doce e tímida. Nesta fala: com preocupação, baixinho, como quem conta um segredo, com ênfase.');
  assert.equal(deliveryStyle(line('Amanhã você brinca com a gente de novo?'), fofo, Language.PORTUGUESE),
    'Fale em português do Brasil, com voz doce e tímida. Nesta fala: perguntando, com curiosidade, subindo o tom no fim.');
});

test('a plain line keeps the character style as it is; without a style, the default of the language and the personality', () => {
  assert.equal(deliveryStyle(line('O Fofo tem um segredo.', { expression: 'neutral' }), fofo, Language.PORTUGUESE), fofo.style);
  assert.equal(deliveryStyle(line('Viu?'), { personality: 'menina corajosa' }, Language.PORTUGUESE),
    'Fale em português do Brasil, com sotaque brasileiro, de forma natural, como menina corajosa. Nesta fala: perguntando, com curiosidade, subindo o tom no fim.');
  assert.equal(deliveryStyle(line('Wow!', { expression: 'excited' }), {}, Language.ENGLISH), 'Speak in natural American English. In this line: excited, with emphasis.');
});

test('the pace of a line (the voices that take a speed): a little faster when excited, a little slower when thinking or worried', () => {
  assert.equal(deliveryPace(line('Vamos!', { expression: 'excited' }), 1), 1.05);
  assert.equal(deliveryPace(line('Hmm.', { expression: 'thinking' }), 0.9), 0.855);
  assert.equal(deliveryPace(line('Oi.'), 1), 1);
});

test('a paced line (a project with an audience) asks for a lively pace in the base style; unpaced, the style is as before', () => {
  const paced = { ...fofo, paced: true };
  assert.equal(deliveryStyle(line('O Fofo tem um segredo.'), paced, Language.PORTUGUESE),
    'Fale em português do Brasil, com voz doce e tímida, em ritmo de conversa animada, sem arrastar as palavras');
  assert.equal(deliveryStyle(line('Viu?'), paced, Language.PORTUGUESE),
    'Fale em português do Brasil, com voz doce e tímida, em ritmo de conversa animada, sem arrastar as palavras. Nesta fala: perguntando, com curiosidade, subindo o tom no fim.');
  assert.equal(deliveryStyle(line('Wow!', { expression: 'excited' }), { paced: true }, Language.ENGLISH),
    'Speak in natural American English, at a lively conversational pace, not drawn out. In this line: excited, with emphasis.');
  assert.equal(deliveryStyle(line('O Fofo tem um segredo.'), { ...fofo, paced: false }, Language.PORTUGUESE), fofo.style);
  assert.doesNotMatch(deliveryStyle(line('Viu?'), fofo, Language.PORTUGUESE), /ritmo/);
});

test('a paced line does not hesitate at an ellipsis; an unpaced one still does', () => {
  const line = { text: () => 'Eu até podia ajudar... mas e se eu derrubar tudo', expression: () => undefined, pose: () => undefined };
  const language = Language.of('pt-BR');
  assert.ok(deliveryStyle(line, {}, language).includes('hesitação'));
  assert.ok(!deliveryStyle(line, { paced: true }, language).includes('hesitação'));
});
