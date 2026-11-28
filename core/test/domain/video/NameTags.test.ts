import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NameTags } from '../../../src/domain/video/NameTags.ts';
import { LessonPresenters } from '../../../src/domain/lesson/LessonPresenters.ts';
import { SafeArea } from '../../../src/domain/layout/SafeArea.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';

const wide = AspectRatio.of('16:9');
const presenters = [{ id: 'lia', name: 'Lia' }, { id: 'teo', name: 'Téo' }];

test('a name tag reads at 24–26 px and sits clear of the shadow under the feet', () => {
  for (const spots of [LessonPresenters.beside(['lia', 'teo'], wide), LessonPresenters.onStage(['lia', 'teo'], wide)]) {
    const tags = NameTags.for(presenters, spots, { area: SafeArea.for(wide) });
    tags.forEach((tag, index) => {
      assert.ok(tag.block.fit.size >= 24 && tag.block.fit.size <= 26, `${tag.block.fit.size}`);
      assert.ok(tag.block.rectangle.y >= spots[index]!.y + 20, `${tag.block.rectangle.y} vs feet ${spots[index]!.y}`);
    });
  }
});
