import { test } from 'node:test';
import assert from 'node:assert/strict';
import { StoryOpening } from '../../../src/domain/script/StoryOpening.ts';
import { Line } from '../../../src/domain/script/Line.ts';
import { Chapter } from '../../../src/domain/script/Chapter.ts';
import type { Scene } from '../../../src/domain/script/Scene.ts';
import { CharacterId } from '../../../src/domain/values/CharacterId.ts';
import { Language } from '../../../src/domain/values/Language.ts';

const empty: Scene = { type: 'scenario', background: {}, characters: [] };
const withAna: Scene = { ...empty, characters: [{ character: 'ana', position: 'center' }] };
const line = (text: string, scene?: Scene) => Line.of(CharacterId.NARRATOR, { id: text.slice(0, 3), chapter: Chapter.of(1), text, scene });
const NINE_WORDS = 'um dois três quatro cinco seis sete oito nove';

test('the empty opening lasts while the scenes on screen have no character, lines that inherit the scene included', () => {
  const lines = [line(NINE_WORDS, empty), line(NINE_WORDS), line('ana chega', withAna), line(NINE_WORDS, empty)];
  assert.equal(StoryOpening.emptySeconds(lines, Language.PORTUGUESE), 18 / 1.8);
});
test('a story that opens with a character on screen has no empty opening', () => {
  assert.equal(StoryOpening.emptySeconds([line(NINE_WORDS, withAna), line(NINE_WORDS, empty)], Language.PORTUGUESE), 0);
});
test('a lesson scene ends the empty opening too: it has its own content', () => {
  assert.equal(StoryOpening.emptySeconds([line(NINE_WORDS, { type: 'talk' })], Language.ENGLISH), 0);
});
test('the opening may stay empty for a moment: the limit is two seconds', () => {
  assert.equal(StoryOpening.isTooLong(2), false);
  assert.equal(StoryOpening.isTooLong(2.5), true);
});
