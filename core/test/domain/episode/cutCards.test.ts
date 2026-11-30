import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CUT_SECONDS, cutCards } from '../../../src/domain/episode/cutCards.ts';
import { Language } from '../../../src/domain/values/Language.ts';

const texts = (cards: ReturnType<typeof cutCards>) => [cards.intro.text, cards.outro.text];

test('a middle part: "Parte N" before it and the call for comments after it', () => {
  const cards = cutCards({ number: 2, last: false, closing: true, language: Language.PORTUGUESE });
  assert.deepEqual(texts(cards), ['Parte 2', 'O que acontece agora? Comenta!']);
  assert.deepEqual([cards.intro.kind, cards.outro.kind], ['part', 'call']);
  assert.deepEqual([cards.intro.seconds, cards.outro.seconds], [CUT_SECONDS.intro, CUT_SECONDS.outro]);
  assert.deepEqual(CUT_SECONDS, { intro: 1.2, outro: 3 });
});

test('the last part of an episode with a closing points to the full episode', () => {
  const cards = cutCards({ number: 4, last: true, closing: true, language: Language.PORTUGUESE });
  assert.deepEqual(texts(cards), ['Parte 4', 'Fim! O episódio completo está no YouTube.']);
  assert.equal(cards.outro.kind, 'end');
});

test('the last part without a closing still asks for comments', () => {
  assert.equal(cutCards({ number: 3, last: true, closing: false, language: Language.PORTUGUESE }).outro.text, 'O que acontece agora? Comenta!');
});

test('the cards in English', () => {
  assert.deepEqual(texts(cutCards({ number: 2, last: false, closing: true, language: Language.ENGLISH })), ['Part 2', 'What happens next? Tell us in the comments!']);
  assert.equal(cutCards({ number: 5, last: true, closing: true, language: Language.ENGLISH }).outro.text, 'The end! The full episode is on YouTube.');
});
