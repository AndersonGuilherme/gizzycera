import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CAPTION_LAYOUTS, captionFormatOf } from '../../../src/domain/caption/captionLayouts.ts';
import { Box } from '../../../src/domain/layout/Box.ts';
import { SafeArea } from '../../../src/domain/layout/SafeArea.ts';
import { HudLayout, TALLEST_HUD } from '../../../src/domain/scenario/HudLayout.ts';
import { GaugeLayout } from '../../../src/domain/series/GaugeLayout.ts';
import { surroundingsOf } from '../../../src/domain/series/gaugeSurroundings.ts';
import type { GaugeState } from '../../../src/domain/series/GaugeTrack.ts';
import type { ScenarioScene } from '../../../src/domain/script/Scene.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';
import { Language } from '../../../src/domain/values/Language.ts';

const state = (definition: GaugeState['definition'], value: number, changedAt = 0): GaugeState => ({ definition, value, changedAt });
const DAY = { id: 'dia', kind: 'day', label: 'Dia' } as const;
const THREE = [
  state({ id: 'vento', kind: 'meter', label: 'Vento', max: 100 }, 40),
  state({ id: 'pipas', kind: 'counter', label: 'Pipas', emblem: 'kite' }, 3),
  state(DAY, 2),
];
const language = Language.PORTUGUESE;
const hudOf = (aspect: AspectRatio) => Box.of('HUD', HudLayout.for(TALLEST_HUD, aspect).panel);
const around = (characters: ScenarioScene['characters'], aspect: AspectRatio, hud = false) =>
  surroundingsOf({ type: 'scenario', background: { vector: 'field' }, characters, ...(hud ? { hud: TALLEST_HUD } : {}) }, aspect);
// Fofo, Nina and Pino of the example, side by side (16:9): the hat of the middle one rises about 50 px above its head box.
const TRIO: ScenarioScene['characters'] = [{ character: 'nina', position: 'left' }, { character: 'pino', position: 'center' }, { character: 'fofo', position: 'right' }];

for (const text of ['16:9', '9:16'] as const) {
  const aspect = AspectRatio.of(text);

  test(`${text}: three tags are inside the safe area, apart from each other, the HUD and the caption`, () => {
    const boxes = GaugeLayout.for(THREE, aspect, { language, frame: 1000, hud: true }).boxes();
    const caption = CAPTION_LAYOUTS.words.box('Olha só o que tem aqui no campo hoje.', aspect, captionFormatOf('story', 'scenario', aspect));
    assert.deepEqual(boxes.outsideOf(SafeArea.for(aspect)), []);
    assert.deepEqual(boxes.overlappingPairs(), []);
    assert.deepEqual(boxes.overflowingTexts(), []);
    assert.deepEqual(boxes.overlapping(hudOf(aspect)), []);
    assert.deepEqual(boxes.overlapping(caption), []);
  });

  test(`${text}: the day card shows within 2 s of a day change, and only then`, () => {
    const day = [state(DAY, 4, 100)];
    const card = (frame: number, lang = language) => GaugeLayout.for(day, aspect, { language: lang, frame }).card;
    assert.equal(card(130)?.text, 'DIA 4');
    assert.equal(card(130, Language.ENGLISH)?.text, 'DAY 4');
    assert.equal(card(160), undefined);
  });

  test(`${text}: the card is inside the safe area, in the upper third, and readable`, () => {
    const drawing = GaugeLayout.for([state(DAY, 12, 0)], aspect, { language });
    assert.deepEqual(drawing.boxes().outsideOf(SafeArea.for(aspect)), []);
    assert.deepEqual(drawing.boxes().overflowingTexts(), []);
    const card = drawing.card!.rectangle;
    assert.ok(card.y + card.height <= aspect.height() / 3, `${card.y + card.height}`);
  });

  test(`${text}: with a HUD the tags and the card stay clear of it`, () => {
    const drawing = GaugeLayout.for([...THREE.slice(0, 2), state(DAY, 3)], aspect, { language, hud: true });
    assert.deepEqual(drawing.allBoxes().overlapping(hudOf(aspect)), []);
  });
}

test('16:9: the card keeps above the real heads of three characters and out of the HUD, shrinking to fit', () => {
  const aspect = AspectRatio.of('16:9');
  const surroundings = around(TRIO, aspect, true);
  const drawing = GaugeLayout.for([state(DAY, 2)], aspect, { language, ...surroundings });
  const card = drawing.card!.rectangle;
  const covered = surroundings.heads!.filter((head) => head.x < card.x + card.width && head.x + head.width > card.x);
  assert.ok(covered.length > 0 && covered.every((head) => card.y + card.height <= head.y - 50), `${card.y + card.height}`);
  assert.ok(card.height >= 170 && card.height < 200, `${card.height}`);
  assert.deepEqual(drawing.boxes().overlapping(hudOf(aspect)), []);
  assert.deepEqual(drawing.boxes().outsideOf(SafeArea.for(aspect)), []);
  assert.deepEqual(drawing.boxes().overflowingTexts(), []);
});

test('16:9: a single centred character: the card moves aside to the right and keeps its size', () => {
  const aspect = AspectRatio.of('16:9');
  const surroundings = around([{ character: 'fofo', position: 'center' }], aspect);
  const { card } = GaugeLayout.for([state(DAY, 2)], aspect, { language, ...surroundings });
  const head = surroundings.heads![0]!;
  assert.ok(card!.rectangle.x >= head.x + head.width);
  assert.equal(card!.rectangle.height, 200);
});

test('16:9: when no place clears the heads the card says so instead of covering them', () => {
  const aspect = AspectRatio.of('16:9');
  const heads = [{ x: 96, y: 150, width: 1728, height: 240 }];
  const drawing = GaugeLayout.for([state(DAY, 2)], aspect, { language, heads });
  assert.deepEqual(drawing.boxes().overflowingTexts().map((box) => box.label), ['cartão do dia (sem espaço acima das cabeças)']);
});

test('9:16: the card sits under the tallest HUD and above the heads; tags start at the safe top without a HUD', () => {
  const aspect = AspectRatio.of('9:16');
  const surroundings = around([{ character: 'nina', position: 'center' }], aspect, true);
  const drawing = GaugeLayout.for([state(DAY, 3)], aspect, { language, ...surroundings });
  assert.deepEqual(drawing.boxes().overlapping(hudOf(aspect)), []);
  assert.ok(drawing.card!.rectangle.y + drawing.card!.rectangle.height <= surroundings.heads![0]!.y - 50);
  const bare = GaugeLayout.for(THREE.slice(0, 2), aspect, { language, frame: 1000 });
  assert.equal(bare.tags[0]!.rectangle.y, SafeArea.for(aspect).y);
});

test('on a day change the boxes are the card; allBoxes adds the tags that show after it', () => {
  const aspect = AspectRatio.of('16:9');
  const drawing = GaugeLayout.for(THREE, aspect, { language });
  assert.deepEqual(drawing.boxes().overlappingPairs(), []);
  assert.equal(drawing.tags.length, 3);
  assert.equal(drawing.allBoxes().overlapping(Box.of('tudo', { x: 0, y: 0, width: 1920, height: 1080 })).length, 4);
});

test('tag and card sizes of each aspect, with a 12 px gap', () => {
  const wide = GaugeLayout.for(THREE.slice(0, 2), AspectRatio.of('16:9'), { language, frame: 1000 });
  assert.deepEqual(wide.tags.map((tag) => [tag.rectangle.width, tag.rectangle.height]), [[300, 64], [300, 64]]);
  assert.equal(wide.tags[1]!.rectangle.y - (wide.tags[0]!.rectangle.y + 64), 12);
  const tall = GaugeLayout.for(THREE.slice(0, 1), AspectRatio.of('9:16'), { language, frame: 1000 });
  assert.deepEqual([tall.tags[0]!.rectangle.width, tall.tags[0]!.rectangle.height], [340, 72]);
  const card = (text: '16:9' | '9:16') => GaugeLayout.for([state(DAY, 1)], AspectRatio.of(text), { language, frame: 5 }).card!.rectangle;
  assert.deepEqual([card('16:9').width, card('16:9').height, card('9:16').width, card('9:16').height], [640, 200, 760, 220]);
});

test('a meter shows its bar as value over max; a counter its label and value', () => {
  const [meter, counter] = GaugeLayout.for(THREE, AspectRatio.of('16:9'), { language, frame: 1000 }).tags;
  assert.equal(Math.round((meter!.bar!.fill.width / meter!.bar!.track.width) * 100), 40);
  assert.equal(counter!.text, 'Pipas 3');
});
