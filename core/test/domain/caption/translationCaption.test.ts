import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WORD_CAPTIONS } from '../../../src/domain/caption/captionLayouts.ts';
import { TRANSLATION_CAPTION } from '../../../src/domain/caption/translationCaption.ts';
import { SafeArea } from '../../../src/domain/layout/SafeArea.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';

const VERTICAL = AspectRatio.of('9:16');
const HORIZONTAL = AspectRatio.of('16:9');

test('the translation sits right under the word caption, as wide as it, inside the frame', () => {
  for (const aspect of [VERTICAL, HORIZONTAL]) {
    const caption = WORD_CAPTIONS.rectangle(aspect, 'story');
    const place = TRANSLATION_CAPTION.rectangle(aspect, 'story');
    assert.equal(place.y, caption.y + caption.height);
    assert.equal(place.x, caption.x);
    assert.equal(place.width, caption.width);
    assert.ok(place.y + place.height <= aspect.height());
  }
});

test('in 9:16 the translation stays above the Reels and Shorts buttons (the safe area)', () => {
  const place = TRANSLATION_CAPTION.rectangle(VERTICAL, 'story');
  const safe = SafeArea.for(VERTICAL);
  assert.ok(place.y + place.height <= safe.y + safe.height);
});

test('a short translation keeps its base size on one line; a long one shrinks to fit one line', () => {
  const short = TRANSLATION_CAPTION.fit('Quem é você?', VERTICAL, 'story');
  assert.deepEqual([short.lines, short.size, short.fits], [['Quem é você?'], TRANSLATION_CAPTION.font(VERTICAL).baseSize(), true]);
  const long = TRANSLATION_CAPTION.fit('Ano do Senhor de 1260 · Ivo de Bolonha · Helena, a estrangeira, que veio de longe', HORIZONTAL, 'story');
  assert.equal(long.lines.length, 1);
  assert.ok(long.size < TRANSLATION_CAPTION.font(HORIZONTAL).baseSize());
});
