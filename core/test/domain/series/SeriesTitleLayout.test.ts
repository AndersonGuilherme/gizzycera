import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SafeArea } from '../../../src/domain/layout/SafeArea.ts';
import { SeriesTitleLayout } from '../../../src/domain/series/SeriesTitleLayout.ts';
import type { SeriesTitleScene } from '../../../src/domain/series/SeriesTitleScene.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';

const scene: SeriesTitleScene = { type: 'series-title', name: 'Fofo e a Turma', question: 'Um espirro pode salvar a festa?' };
const longQuestion: SeriesTitleScene = { ...scene, question: 'Será que um espirro muito grande consegue salvar a festa de aniversário de todos os amigos?'.slice(0, 90) };

for (const text of ['16:9', '9:16'] as const) {
  const aspect = AspectRatio.of(text);

  test(`the title card stays in the safe area, apart and readable in ${text}`, () => {
    for (const each of [scene, longQuestion]) {
      const boxes = SeriesTitleLayout.for(each, aspect).boxes();
      assert.deepEqual(boxes.outsideOf(SafeArea.for(aspect)), []);
      assert.deepEqual(boxes.overlappingPairs(), []);
      assert.deepEqual(boxes.overflowingTexts(), []);
    }
  });

  test(`the emblem is 160 px, above the name, centred in ${text}`, () => {
    const { emblem, name, question } = SeriesTitleLayout.for(scene, aspect);
    const safe = SafeArea.for(aspect);
    assert.equal(emblem.width, 160);
    assert.equal(emblem.height, 160);
    assert.ok(emblem.y + emblem.height <= name.rectangle.y);
    assert.ok(name.bottom() <= question.rectangle.y);
    assert.equal(Math.round(emblem.x + emblem.width / 2), Math.round(safe.x + safe.width / 2));
  });
}

test('the name is 120 px in 16:9 and 104 px in 9:16, the question 52 and 48', () => {
  const wide = SeriesTitleLayout.for(scene, AspectRatio.of('16:9'));
  const tall = SeriesTitleLayout.for(scene, AspectRatio.of('9:16'));
  assert.equal(wide.name.content.font.baseSize(), 120);
  assert.equal(tall.name.content.font.baseSize(), 104);
  assert.equal(wide.question.content.font.baseSize(), 52);
  assert.equal(tall.question.content.font.baseSize(), 48);
  assert.equal(tall.name.content.font.family(), 'display');
  assert.equal(tall.question.content.font.maximumLines(), 3);
});
