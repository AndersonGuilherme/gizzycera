import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blankSeries, editedGauge, lookOf, seriesToSave, withGauge, withLook, withoutGauge } from '../../src/renderer/idea/seriesForm.ts';

test('a new series starts with the default look; a colour or an emblem changes only itself', () => {
  const series = withLook(blankSeries(), { accent: '#ff0000' });
  assert.deepEqual(lookOf(series), { background: '#1d3557', accent: '#ff0000', text: '#ffffff', emblem: 'star' });
  assert.equal(lookOf(withLook(series, { emblem: 'kite' })).accent, '#ff0000');
});

test('at most three gauges; only a meter keeps a maximum; a gauge can be taken out', () => {
  const four = withGauge(withGauge(withGauge(withGauge(blankSeries()))));
  assert.equal(four.gauges?.length, 3);
  const meter = editedGauge(four, 0, { kind: 'meter', max: 50 });
  assert.deepEqual(meter.gauges?.[0], { id: '', kind: 'meter', label: '', max: 50 });
  assert.deepEqual(editedGauge(meter, 0, { kind: 'day' }).gauges?.[0], { id: '', kind: 'day', label: '' });
  assert.equal(withoutGauge(meter, 0).gauges?.length, 2);
});

test('a gauge made a meter saves the maximum the editor shows', () => {
  const [, second] = editedGauge(withGauge(withGauge(blankSeries())), 1, { kind: 'meter' }).gauges ?? [];
  assert.deepEqual(second, { id: '', kind: 'meter', label: '', max: 100 });
});

test('the series saved: trimmed, new gauges named after their label (unique, starting with a letter), saved ids kept', () => {
  const series = {
    ...blankSeries(), name: '  Fofo e a Turma ', cast: [],
    gauges: [{ id: 'vento', kind: 'meter' as const, label: 'Vento', max: 100 }, { id: '', kind: 'counter' as const, label: ' Vento ' }, { id: '', kind: 'day' as const, label: '3 Dias à frente' }],
  };
  const saved = seriesToSave(series);
  assert.equal(saved.name, 'Fofo e a Turma');
  assert.equal('cast' in saved, false);
  assert.deepEqual(saved.gauges?.map(({ id, label }) => `${id}:${label}`), ['vento:Vento', 'vento-2:Vento', 'dias-a-frente:3 Dias à frente']);
  assert.equal('gauges' in seriesToSave(blankSeries()), false);
});
