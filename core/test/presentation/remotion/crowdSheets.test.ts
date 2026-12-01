import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CROWD_PRESETS } from '../../../src/domain/crowd/CrowdPresets.ts';
import { crowdSheet } from '../../../src/presentation/remotion/crowdSheets.ts';

const overlaps = (one: { x: number; y: number; width: number; height: number }, other: typeof one) =>
  one.x < other.x + other.width && other.x < one.x + one.width && one.y < other.y + other.height && other.y < one.y + one.height;

test('the festival sheet shows the festival crowd sad and cheering, in 16:9 and in 9:16, over the field', () => {
  const { panels } = crowdSheet({ sheet: 'festival' });
  assert.deepEqual(panels.map(({ aspect, crowd }) => `${aspect} ${crowd.preset} ${crowd.mood}`), [
    '16:9 festival sad', '16:9 festival cheering', '9:16 festival sad', '9:16 festival cheering',
  ]);
  assert.ok(panels.every(({ background }) => background === 'field'));
});

test('the presets sheet shows every preset in one aspect', () => {
  const { panels } = crowdSheet({ sheet: 'presets', aspect: '9:16' });
  assert.deepEqual(panels.map(({ crowd }) => crowd.preset), [...CROWD_PRESETS]);
  assert.ok(panels.every(({ aspect }) => aspect === '9:16'));
});

test('the panels keep their aspect, fit the canvas and never overlap', () => {
  for (const props of [{ sheet: 'festival' }, { sheet: 'presets', aspect: '16:9' }, { sheet: 'presets', aspect: '9:16' }] as const) {
    const { width, height, panels } = crowdSheet(props);
    panels.forEach((panel, index) => {
      const ratio = panel.aspect === '16:9' ? 16 / 9 : 9 / 16;
      assert.ok(Math.abs(panel.width / panel.height - ratio) < 0.01, `${props.sheet} ${index}`);
      assert.ok(panel.x >= 0 && panel.y >= 0 && panel.x + panel.width <= width && panel.y + panel.height <= height);
      assert.ok(panels.every((other, at) => at === index || !overlaps(panel, other)));
    });
  }
});

test('the period sheet shows the street, the audience and the class in a look, in both aspects, over period settings', () => {
  for (const look of ['medieval', 'friars'] as const) {
    const { panels } = crowdSheet({ sheet: 'period', look });
    assert.deepEqual(panels.map(({ aspect, crowd }) => `${aspect} ${crowd.preset} ${crowd.look}`), ['16:9', '9:16'].flatMap((aspect) =>
      ['street', 'audience', 'classroom'].map((preset) => `${aspect} ${preset} ${look}`)));
    assert.deepEqual([...new Set(panels.map(({ background }) => background))], ['bologna-street', 'medieval-study', 'medieval-workshop']);
  }
});
