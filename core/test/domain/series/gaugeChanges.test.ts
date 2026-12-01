import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Chapter } from '../../../src/domain/script/Chapter.ts';
import { Line, type LineData } from '../../../src/domain/script/Line.ts';
import { gaugeChangesOf } from '../../../src/domain/series/gaugeChanges.ts';
import { GaugeTrack } from '../../../src/domain/series/GaugeTrack.ts';
import { CharacterId } from '../../../src/domain/values/CharacterId.ts';

const line = (id: string, data: Partial<LineData> = {}) => Line.of(CharacterId.of('nina'), { id, chapter: Chapter.of(1), text: 'Oi.', ...data });
const DEFINITIONS = [{ id: 'pipas', kind: 'counter' as const, label: 'Pipas' }];

test('a line without beat gauges gives what it gave before: its own values at its start', () => {
  const lines = [line('1', { gauges: { pipas: 1 } }), line('2'), line('3', { gauges: { pipas: null } })];
  const frames = [{ start: 0, beats: [] }, { start: 50, beats: [] }, { start: 90, beats: [] }];
  assert.deepEqual(gaugeChangesOf(lines, frames), [{ frame: 0, values: { pipas: 1 } }, { frame: 90, values: { pipas: null } }]);
});

test('the line\'s own values come first, then each beat at its frame; within one frame the later beat wins', () => {
  const counting = line('1', { gauges: { pipas: 0 }, beats: [{ gauges: { pipas: 1 } }, {}, { gauges: { pipas: 2 } }] });
  const changes = gaugeChangesOf([counting], [{ start: 10, beats: [10, 20, 10] }]);
  assert.deepEqual(changes, [{ frame: 10, values: { pipas: 0 } }, { frame: 10, values: { pipas: 1 } }, { frame: 10, values: { pipas: 2 } }]);
  assert.equal(GaugeTrack.of({ definitions: DEFINITIONS, changes }).at(10)[0]?.value, 2);
});

test('the changes are in timeline order across lines', () => {
  const lines = [line('1', { beats: [{ gauges: { pipas: 1 } }, { gauges: { pipas: 2 } }] }), line('2', { gauges: { pipas: 3 } })];
  const changes = gaugeChangesOf(lines, [{ start: 0, beats: [5, 40] }, { start: 30, beats: [] }]);
  assert.deepEqual(changes.map(({ frame }) => frame), [5, 30, 40]);
});
