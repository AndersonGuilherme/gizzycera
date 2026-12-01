import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crowdHeadBox, crowdLayout } from '../../../src/domain/crowd/CrowdLayout.ts';
import { CROWD_LIMITS, CROWD_PRESETS, type CrowdJson } from '../../../src/domain/crowd/CrowdPresets.ts';
import type { Rectangle } from '../../../src/domain/layout/Box.ts';
import { BackdropLayout } from '../../../src/domain/scenario/BackdropLayout.ts';
import { ElementPlacement } from '../../../src/domain/stage/ElementPlacement.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';

const ASPECTS = [AspectRatio.HORIZONTAL, AspectRatio.VERTICAL];
const EVERY = CROWD_PRESETS.flatMap((preset) => ASPECTS.map((aspect) => ({ preset, aspect })));
const placeOf = (aspect: AspectRatio, keepClear: readonly Rectangle[] = []) => ({ backdrop: BackdropLayout.for(aspect), aspect, keepClear });
const meets = (one: Rectangle, other: Rectangle): boolean =>
  one.x < other.x + other.width && other.x < one.x + one.width && one.y < other.y + other.height && other.y < one.y + one.height;

test('density 0 draws nobody', () => {
  for (const preset of CROWD_PRESETS) {
    assert.deepEqual(crowdLayout({ preset, density: 0 }, placeOf(AspectRatio.HORIZONTAL)), []);
  }
});

test('density 1 stays within the crowd limit in every preset and aspect', () => {
  for (const { preset, aspect } of EVERY) {
    const figures = crowdLayout({ preset, density: 1 }, placeOf(aspect));
    assert.ok(figures.length > 0 && figures.length <= CROWD_LIMITS.figures, `${preset} ${aspect.text()}: ${figures.length}`);
  }
});

test('the narrow 9:16 stage takes fewer figures than 16:9 in every preset', () => {
  for (const preset of CROWD_PRESETS) {
    const wide = crowdLayout({ preset, density: 1 }, placeOf(AspectRatio.HORIZONTAL)).length;
    const tall = crowdLayout({ preset, density: 1 }, placeOf(AspectRatio.VERTICAL)).length;
    assert.ok(tall < wide, `${preset}: ${tall} vs ${wide}`);
  }
});

test('the density scales the count, and the default density is 0.6', () => {
  const full = crowdLayout({ preset: 'festival', density: 1 }, placeOf(AspectRatio.HORIZONTAL)).length;
  const half = crowdLayout({ preset: 'festival', density: 0.5 }, placeOf(AspectRatio.HORIZONTAL)).length;
  const plain = crowdLayout({ preset: 'festival' }, placeOf(AspectRatio.HORIZONTAL)).length;
  assert.equal(half, Math.round(0.5 * full));
  assert.equal(plain, Math.round(0.6 * full));
});

test('every figure stands in the background band, behind the cast line, at 0.32–0.52 of a person', () => {
  const figures = EVERY.flatMap(({ preset, aspect }) => crowdLayout({ preset, density: 1 }, placeOf(aspect)).map((figure) => ({ figure, aspect })));
  for (const { figure, aspect } of figures) {
    const { horizon, ground } = BackdropLayout.for(aspect);
    assert.ok(figure.feet >= horizon && figure.feet <= ground - 0.05 * figure.height, `${aspect.text()} feet ${figure.feet}`);
    const share = figure.height / ElementPlacement.characterHeight(aspect);
    assert.ok(share >= CROWD_LIMITS.minScale - 1e-9 && share <= CROWD_LIMITS.maxScale + 1e-9, `share ${share}`);
  }
});

test('back rows come first and are smaller than the front ones', () => {
  const figures = crowdLayout({ preset: 'audience', density: 1 }, placeOf(AspectRatio.HORIZONTAL));
  const rows = figures.map((figure) => figure.row);
  assert.deepEqual(rows, [...rows].sort((one, other) => one - other));
  const tallest = (row: number) => Math.max(...figures.filter((figure) => figure.row === row).map((figure) => figure.height));
  const shortest = (row: number) => Math.min(...figures.filter((figure) => figure.row === row).map((figure) => figure.height));
  assert.ok(tallest(0) < shortest(2));
});

test('a keep-clear rectangle over the top third drops every figure whose head would meet it', () => {
  for (const aspect of ASPECTS) {
    const top = { x: 0, y: 0, width: aspect.width(), height: aspect.height() / 3 + 400 };
    const all = crowdLayout({ preset: 'festival', density: 1 }, placeOf(aspect));
    const kept = crowdLayout({ preset: 'festival', density: 1 }, placeOf(aspect, [top]));
    assert.ok(kept.length < all.length, `${aspect.text()}: ${kept.length} of ${all.length}`);
    assert.ok(kept.every((figure) => !meets(crowdHeadBox(figure), top)));
  }
});

test('the same crowd gives the same figures, and another seed other ones', () => {
  const crowd: CrowdJson = { preset: 'street', density: 0.8, seed: 'praça' };
  assert.deepEqual(crowdLayout(crowd, placeOf(AspectRatio.HORIZONTAL)), crowdLayout(crowd, placeOf(AspectRatio.HORIZONTAL)));
  assert.notDeepEqual(crowdLayout(crowd, placeOf(AspectRatio.HORIZONTAL)), crowdLayout({ ...crowd, seed: 'feira' }, placeOf(AspectRatio.HORIZONTAL)));
});

test('the mood never moves anybody: the layout is the same in every mood', () => {
  const sad = crowdLayout({ preset: 'festival', mood: 'sad' }, placeOf(AspectRatio.VERTICAL));
  const cheering = crowdLayout({ preset: 'festival', mood: 'cheering' }, placeOf(AspectRatio.VERTICAL));
  assert.deepEqual(sad, cheering);
});

test('the festival is a standing crowd; the classroom, the audience and the bus sit on seats', () => {
  const seatedOf = (preset: CrowdJson['preset']) => crowdLayout({ preset, density: 1 }, placeOf(AspectRatio.HORIZONTAL)).every((figure) => figure.seated);
  assert.deepEqual(CROWD_PRESETS.map(seatedOf), CROWD_PRESETS.map((preset) => ['classroom', 'audience', 'bus'].includes(preset)));
});

test('the head box is wide enough for the hair and the raised hands (they never graze the HUD)', () => {
  for (const figure of crowdLayout({ preset: 'festival', density: 1 }, placeOf(AspectRatio.HORIZONTAL))) {
    const box = crowdHeadBox(figure);
    // A raised hand reaches about 0.26 of the height to the side (arm and fist) and a ponytail 0.255: the box spans more.
    assert.ok(box.width / 2 >= 0.27 * figure.height - 1e-9, `${box.width / figure.height}`);
    assert.ok(Math.abs(box.x + box.width / 2 - figure.x) < 1e-9);
  }
});
