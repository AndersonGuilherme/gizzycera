import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CutCardLayout } from '../../../src/domain/episode/CutCardLayout.ts';
import { cutCards } from '../../../src/domain/episode/cutCards.ts';
import { SafeArea } from '../../../src/domain/layout/SafeArea.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';
import { Language } from '../../../src/domain/values/Language.ts';

const CARDS = [Language.PORTUGUESE, Language.ENGLISH].flatMap((language) => {
  const [middle, last] = [false, true].map((isLast) => cutCards({ number: 12, last: isLast, closing: true, language }));
  return [middle!.intro, middle!.outro, last!.outro];
});

for (const aspect of [AspectRatio.VERTICAL, AspectRatio.HORIZONTAL]) {
  test(`every card text fits and stays in the safe area, under its emblem, in ${aspect.vertical() ? '9:16' : '16:9'}`, () => {
    const safe = SafeArea.for(aspect);
    for (const card of CARDS) {
      const { emblem, text } = CutCardLayout.for(card, aspect);
      const box = text.rectangle;
      assert.ok(text.fit.fits, `${card.text} fits`);
      assert.ok(box.x >= safe.x && box.x + box.width <= safe.x + safe.width, card.text);
      assert.ok(emblem.y >= safe.y && text.bottom() <= safe.y + safe.height, card.text);
      assert.ok(emblem.y + emblem.height < box.y, card.text);
    }
  });
}
