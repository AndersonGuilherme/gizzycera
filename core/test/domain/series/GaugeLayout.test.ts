import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CAPTION_LAYOUTS, captionFormatOf } from '../../../src/domain/caption/captionLayouts.ts';
import { Box } from '../../../src/domain/layout/Box.ts';
import { SafeArea } from '../../../src/domain/layout/SafeArea.ts';
import { HudLayout, TALLEST_HUD } from '../../../src/domain/scenario/HudLayout.ts';
import { GaugeLayout } from '../../../src/domain/series/GaugeLayout.ts';
import type { GaugeState } from '../../../src/domain/series/GaugeTrack.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';
import { Language } from '../../../src/domain/values/Language.ts';

const state = (definition: GaugeState['definition'], value: number, changedAt = 0): GaugeState => ({ definition, value, changedAt });
const THREE = [
  state({ id: 'vento', kind: 'meter', label: 'Vento', max: 100 }, 40),
  state({ id: 'pipas', kind: 'counter', label: 'Pipas', emblem: 'kite' }, 3),
  state({ id: 'dia', kind: 'day', label: 'Dia' }, 2),
];
const PT = Language.PORTUGUESE;

for (const text of ['16:9', '9:16'] as const) {
  const aspect = AspectRatio.of(text);

  test(`${text}: three tags are inside the safe area, apart from each other, the HUD and the caption`, () => {
    const boxes = GaugeLayout.for(THREE, aspect, PT, 1000).boxes();
    const hud = HudLayout.for(TALLEST_HUD, aspect).panel;
    const caption = CAPTION_LAYOUTS.words.box('Olha só o que tem aqui no campo hoje.', aspect, captionFormatOf('story', 'scenario', aspect));
    assert.deepEqual(boxes.outsideOf(SafeArea.for(aspect)), []);
    assert.deepEqual(boxes.overlappingPairs(), []);
    assert.deepEqual(boxes.overflowingTexts(), []);
    assert.deepEqual(boxes.overlapping(Box.of('HUD', hud)), []);
    assert.deepEqual(boxes.overlapping(caption), []);
  });

  test(`${text}: the day card shows within 2 s of a day change, and only then`, () => {
    const day = [state({ id: 'dia', kind: 'day', label: 'Dia' }, 4, 100)];
    const labels = (frame: number) => GaugeLayout.for(day, aspect, PT, frame).tags.length + (GaugeLayout.for(day, aspect, PT, frame).card ? 10 : 0);
    assert.equal(labels(130), 10);
    assert.equal(labels(160), 1);
    assert.equal(GaugeLayout.for(day, aspect, PT, 130).card?.text, 'DIA 4');
    assert.equal(GaugeLayout.for(day, aspect, Language.ENGLISH, 130).card?.text, 'DAY 4');
  });

  test(`${text}: the card is inside the safe area, in the upper third, and readable`, () => {
    const day = [state({ id: 'dia', kind: 'day', label: 'Dia' }, 12, 0)];
    const boxes = GaugeLayout.for(day, aspect, PT).boxes();
    assert.equal(boxes.outsideOf(SafeArea.for(aspect)).length, 0);
    assert.deepEqual(boxes.overflowingTexts(), []);
    const card = GaugeLayout.for(day, aspect, PT).card!.rectangle;
    assert.ok(card.y + card.height <= aspect.height() / 3, `${card.y + card.height}`);
  });
}

test('9:16: the card sits under the tallest HUD', () => {
  const aspect = AspectRatio.of('9:16');
  const boxes = GaugeLayout.for([state({ id: 'dia', kind: 'day', label: 'Dia' }, 3)], aspect, PT).boxes();
  assert.deepEqual(boxes.overlapping(Box.of('HUD', HudLayout.for(TALLEST_HUD, aspect).panel)), []);
});

test('tag and card sizes of each aspect, with a 12 px gap', () => {
  const wide = GaugeLayout.for(THREE.slice(0, 2), AspectRatio.of('16:9'), PT, 1000);
  assert.deepEqual(wide.tags.map((tag) => [tag.rectangle.width, tag.rectangle.height]), [[300, 64], [300, 64]]);
  assert.equal(wide.tags[1]!.rectangle.y - (wide.tags[0]!.rectangle.y + 64), 12);
  const tall = GaugeLayout.for(THREE.slice(0, 1), AspectRatio.of('9:16'), PT, 1000);
  assert.deepEqual([tall.tags[0]!.rectangle.width, tall.tags[0]!.rectangle.height], [340, 72]);
  assert.deepEqual([wide.card, GaugeLayout.for([THREE[2]!], AspectRatio.of('9:16'), PT, 5).card?.rectangle.width], [undefined, 760]);
});

test('a meter shows its bar as value over max; a counter its label and value', () => {
  const [meter, counter] = GaugeLayout.for(THREE, AspectRatio.of('16:9'), PT, 1000).tags;
  assert.equal(Math.round((meter!.bar!.fill.width / meter!.bar!.track.width) * 100), 40);
  assert.equal(counter!.text, 'Pipas 3');
});
