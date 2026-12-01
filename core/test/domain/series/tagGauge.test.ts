import { test } from 'node:test';
import assert from 'node:assert/strict';
import { partCut } from '../../../src/domain/episode/PartCut.ts';
import type { CutJson } from '../../../src/domain/episode/cutCards.ts';
import { SafeArea } from '../../../src/domain/layout/SafeArea.ts';
import { GaugeLayout } from '../../../src/domain/series/GaugeLayout.ts';
import { GaugeTrack, type GaugeJson } from '../../../src/domain/series/GaugeTrack.ts';
import { DEFAULT_LOOK, GAUGE_KINDS, Series } from '../../../src/domain/series/Series.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';
import { Language } from '../../../src/domain/values/Language.ts';
import { gaugeValuesSchema } from '../../../src/infrastructure/schema/gaugeValuesSchema.ts';
import { seriesSchema } from '../../../src/infrastructure/schema/seriesSchema.ts';
import { props, segment } from '../video/videoFixtures.ts';

const HYPOTHESIS = { id: 'hipotese', kind: 'tag', label: 'HIPÓTESE' } as const;
const COINS = { id: 'moedas', kind: 'counter', label: 'Moedas' } as const;
const language = Language.PORTUGUESE;
const series = (gauge: object) => seriesSchema.safeParse({ version: 1, name: 'Bolso do Futuro', gauges: [gauge] }).success;

test('a tag is a gauge kind; it takes no max', () => {
  assert.ok(GAUGE_KINDS.includes('tag'));
  assert.ok(series(HYPOTHESIS));
  assert.ok(!series({ ...HYPOTHESIS, max: 5 }));
  assert.equal(Series.of({ version: 1, name: 'S', gauges: [HYPOTHESIS] }).gauge('hipotese')?.max, undefined);
});

test('a line shows a tag with true and hides it with null; false and text are rejected', () => {
  assert.ok(gaugeValuesSchema.safeParse({ hipotese: true }).success);
  assert.ok(gaugeValuesSchema.safeParse({ hipotese: null }).success);
  assert.ok(!gaugeValuesSchema.safeParse({ hipotese: false }).success);
  assert.ok(!gaugeValuesSchema.safeParse({ hipotese: 'sim' }).success);
});

test('the track holds a tag from the true that shows it to the null that hides it', () => {
  const track = GaugeTrack.of({ definitions: [HYPOTHESIS], changes: [{ frame: 30, values: { hipotese: true } }, { frame: 90, values: { hipotese: null } }] });
  assert.deepEqual(track.at(10), []);
  assert.deepEqual(track.at(60).map(({ definition }) => definition.id), ['hipotese']);
  assert.deepEqual(track.at(90), []);
});

for (const text of ['16:9', '9:16'] as const) {
  const aspect = AspectRatio.of(text);

  test(`${text}: a tag is its label alone, in the top right corner of the safe area, with no bar and no card`, () => {
    const drawing = GaugeLayout.for([{ definition: HYPOTHESIS, value: 1, changedAt: 0 }], aspect, { language });
    const [tag] = drawing.tags;
    const safe = SafeArea.for(aspect);
    assert.equal(tag!.text, 'HIPÓTESE');
    assert.equal(tag!.bar, undefined);
    assert.equal(drawing.card, undefined);
    assert.deepEqual([tag!.rectangle.x + tag!.rectangle.width, tag!.rectangle.y], [safe.x + safe.width, safe.y]);
    assert.deepEqual(drawing.boxes().overflowingTexts(), []);
  });

  test(`${text}: a tag is static: it is drawn the same on every frame`, () => {
    const at = (frame: number) => GaugeLayout.for([{ definition: HYPOTHESIS, value: 1, changedAt: 0 }], aspect, { language, frame }).tags;
    assert.deepEqual(at(0), at(45));
  });
}

test('the cut of a later part shows a tag set in an earlier part from its first frame', () => {
  const ids = ['01', '02', '03', '04'];
  const segments = ids.map((lineId, index) => segment({ lineId, start: index * 90, lineDuration: 70, totalDuration: 90, sceneKey: index, audio: `voice/${lineId}.wav` }));
  const gauges: GaugeJson = { definitions: [COINS, HYPOTHESIS], changes: [{ frame: 0, values: { moedas: 2 } }, { frame: 90, values: { hipotese: true } }, { frame: 200, values: { moedas: 3 } }] };
  const cut: CutJson = { intro: { kind: 'part', text: 'Parte 22', seconds: 1.2 }, outro: { kind: 'call', text: 'Comenta!', seconds: 3 }, look: DEFAULT_LOOK };
  const part = partCut(props(segments, { gauges }), { lineIds: ['03', '04'] }, cut);
  assert.deepEqual(part.gauges!.changes[0], { frame: 0, values: { moedas: 2, hipotese: true } });
  assert.deepEqual(GaugeTrack.of(part.gauges).at(0).map(({ definition }) => definition.id), ['moedas', 'hipotese']);
});
