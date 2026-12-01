import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CAPTION_LAYOUTS } from '../../../src/domain/caption/captionLayouts.ts';
import { InsertLayout, insertArea } from '../../../src/domain/insert/insertLayout.ts';
import { PAPER_LOOKS, insertPose } from '../../../src/domain/insert/insertPapers.ts';
import { Box, type Rectangle } from '../../../src/domain/layout/Box.ts';
import { SafeArea } from '../../../src/domain/layout/SafeArea.ts';
import { GaugeLayout } from '../../../src/domain/series/GaugeLayout.ts';
import type { GaugeState } from '../../../src/domain/series/GaugeTrack.ts';
import { INSERT_PAPERS, LABEL_CORNERS, type InsertJson } from '../../../src/domain/script/Insert.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';
import { Language } from '../../../src/domain/values/Language.ts';

const ASPECTS = ['16:9', '9:16'] as const;
// A tall drawing (a shovel) and a wide one (a crack along a wall).
const SIZES: Readonly<Record<string, { width: number; height: number }>> = { tall: { width: 40, height: 200 }, wide: { width: 300, height: 100 } };
const sizes = (id: string) => SIZES[id];
const LONGEST = 'Fonderia Agnese · 1370 · o muro rachado';
const CAPTION = 'E foi ali, bem na parede do fundo, que a rachadura apareceu de novo, maior do que antes.';

const inside = (inner: Rectangle, outer: Rectangle): boolean =>
  outer.width > 0 && inner.x >= outer.x - 0.01 && inner.y >= outer.y - 0.01 && inner.x + inner.width <= outer.x + outer.width + 0.01 && inner.y + inner.height <= outer.y + outer.height + 0.01;
const plain = ({ x, y, width, height }: Rectangle): Rectangle => ({ x, y, width, height });
const overlaps = (one: Rectangle, other: Rectangle): boolean => Box.of('a', plain(one)).overlaps(Box.of('b', plain(other)));

// Three gauge tags at the top right, as the series draws them (a tag gauge, a counter and a meter).
function gaugeTags(aspect: AspectRatio): Rectangle[] {
  const states: GaugeState[] = [
    { definition: { id: 'h', kind: 'counter', label: 'Hipótese' }, value: 1, changedAt: 0 },
    { definition: { id: 'p', kind: 'counter', label: 'Provas' }, value: 3, changedAt: 0 },
    { definition: { id: 'v', kind: 'meter', label: 'Vento', max: 10 }, value: 4, changedAt: 0 },
  ];
  return GaugeLayout.for(states, aspect, { language: Language.PORTUGUESE, frame: 999 }).tags.map(({ rectangle }) => rectangle);
}

for (const text of ASPECTS) {
  const aspect = AspectRatio.of(text);

  test(`${text}: the insert area is the safe area above the caption band`, () => {
    const area = insertArea(aspect);
    const safe = SafeArea.for(aspect);
    assert.ok(inside(area, safe));
    const caption = CAPTION_LAYOUTS.words.box(CAPTION, aspect, 'story');
    assert.ok(!overlaps(area, caption), `${JSON.stringify(area)} vs ${JSON.stringify(caption)}`);
  });

  test(`${text}: up to four drawings stay whole inside the room, apart from one another`, () => {
    const insert: InsertJson = { paper: 'table', drawings: [{ id: 'tall' }, { id: 'wide' }, { id: 'tall' }, { id: 'wide' }] };
    const plan = InsertLayout.for(insert, aspect, { sizes });
    assert.equal(plan.drawings.length, 4);
    plan.drawings.forEach(({ rectangle }) => assert.ok(inside(rectangle, plan.room), JSON.stringify(rectangle)));
    plan.drawings.forEach(({ rectangle }, index) => plan.drawings.slice(index + 1).forEach((other) => assert.ok(!overlaps(rectangle, other.rectangle))));
  });

  test(`${text}: a drawing scaled too big or placed off the edge is pulled back inside the room`, () => {
    const plan = InsertLayout.for({ paper: 'paper', drawings: [{ id: 'wide', scale: 3, x: 1, y: 0 }] }, aspect, { sizes });
    assert.ok(inside(plan.drawings[0]!.rectangle, plan.room), JSON.stringify(plan.drawings[0]));
  });
}

const CORNER_CASES = ASPECTS.flatMap((text) => LABEL_CORNERS.map((corner) => ({ aspect: AspectRatio.of(text), text, corner })));
for (const { aspect, text, corner } of CORNER_CASES) {
  test(`${text}: a label at ${corner} stays clear of the caption and of the gauge tags, inside the safe area`, () => {
    const keepOut = gaugeTags(aspect);
    const plan = InsertLayout.for({ paper: 'parchment', label: { text: LONGEST, corner }, drawings: [{ id: 'wide' }] }, aspect, { sizes, keepOut });
    const label = plan.label!.rectangle;
    assert.ok(plan.label!.fit.fits);
    assert.ok(inside(label, SafeArea.for(aspect)), JSON.stringify(label));
    assert.ok(!overlaps(label, CAPTION_LAYOUTS.words.box(CAPTION, aspect, 'story')), 'caption');
    keepOut.forEach((tag) => assert.ok(!overlaps(label, tag), `tag ${JSON.stringify(tag)} label ${JSON.stringify(label)}`));
    plan.drawings.forEach(({ rectangle }) => assert.ok(!overlaps(rectangle, label), 'a drawing under the label'));
    plan.drawings.forEach(({ rectangle }) => keepOut.forEach((tag) => assert.ok(!overlaps(rectangle, tag), 'a drawing under a tag')));
  });
}

test('the papers are mid-tone, their base and the edge they darken to (the surround of a lens included): no brightness jump when the insert cuts in', () => {
  const luminance = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
  };
  const tones = INSERT_PAPERS.flatMap((paper) => (['base', 'edge'] as const).map((part) => ({ name: `${paper} ${part}`, value: luminance(PAPER_LOOKS[paper][part]) })));
  tones.forEach(({ name, value }) => assert.ok(value > 0.12 && value < 0.5, `${name}: ${value.toFixed(3)}`));
});

test('insert motions stay slow: no turn above the sway amplitude, a spin at half the stage pace, a still drawing without one', () => {
  assert.deepEqual(insertPose(undefined, { seconds: 3, phase: 0, mode: 'standard' }), { rotate: 0, lift: 0 });
  const sway = Array.from({ length: 90 }, (_unused, frame) => insertPose('sway', { seconds: frame / 30, phase: 0, mode: 'standard' }).rotate);
  assert.ok(Math.max(...sway.map(Math.abs)) <= 4);
  assert.equal(insertPose('spin', { seconds: 1, phase: 0, mode: 'standard' }).rotate, 45);
  assert.equal(insertPose('spin', { seconds: 1, phase: 0, mode: 'gentle' }).rotate, 22.5);
});
