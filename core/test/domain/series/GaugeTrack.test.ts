import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GaugeTrack, type GaugeJson } from '../../../src/domain/series/GaugeTrack.ts';

const gauges: GaugeJson = {
  definitions: [{ id: 'vento', kind: 'meter', label: 'Vento', max: 100 }, { id: 'pipas', kind: 'counter', label: 'Pipas' }],
  changes: [{ frame: 0, values: { vento: 0 } }, { frame: 90, values: { vento: 40, pipas: 1 } }, { frame: 200, values: { pipas: null } }],
};
const track = GaugeTrack.of(gauges);
const summary = (frame: number) => track.at(frame).map(({ definition, value, changedAt }) => [definition.id, value, changedAt]);

test('a gauge shows from the change that sets it, with its last value and the frame it changed at', () => {
  assert.deepEqual(summary(100), [['vento', 40, 90], ['pipas', 1, 90]]);
  assert.deepEqual(summary(30), [['vento', 0, 0]]);
});

test('a null hides the gauge from then on, the others stay', () => {
  assert.deepEqual(summary(250), [['vento', 40, 90]]);
  assert.deepEqual(summary(199), [['vento', 40, 90], ['pipas', 1, 90]]);
});

test('before the first change, and with no gauges at all, there is nothing', () => {
  assert.deepEqual(GaugeTrack.of({ ...gauges, changes: [{ frame: 50, values: { vento: 1 } }] }).at(49), []);
  assert.deepEqual(GaugeTrack.of(undefined).at(1000), []);
});

test('a change for an id with no definition is ignored', () => {
  assert.deepEqual(GaugeTrack.of({ ...gauges, changes: [{ frame: 0, values: { fantasma: 3 } }] }).at(10), []);
});
