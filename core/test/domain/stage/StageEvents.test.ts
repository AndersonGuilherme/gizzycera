import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stageEventsOf } from '../../../src/domain/stage/StageEvents.ts';
import { stillTrack } from '../../../src/domain/stage/StageTrack.ts';
import { Chapter } from '../../../src/domain/script/Chapter.ts';
import { Line } from '../../../src/domain/script/Line.ts';
import type { ScenarioScene } from '../../../src/domain/script/Scene.ts';
import { CharacterId } from '../../../src/domain/values/CharacterId.ts';

const NINA = CharacterId.of('nina');

test('a line fires its own stage changes at its start and each beat at its frame', () => {
  const line = Line.of(NINA, { id: '01', chapter: Chapter.of(1), text: 'Olha [lá].', moves: [{ who: 'ball', path: 'fall' }], beats: [{ hold: { character: 'nina', prop: 'ball' } }] });
  assert.deepEqual(stageEventsOf(line, [{ frame: 12, changes: { hold: { character: 'nina', prop: 'ball' } } }]),
    [{ frame: 0, changes: { moves: [{ who: 'ball', path: 'fall' }] } }, { frame: 12, changes: { hold: { character: 'nina', prop: 'ball' } } }]);
  assert.deepEqual(stageEventsOf(Line.of(NINA, { id: '02', chapter: Chapter.of(1), text: 'Oi.' }), []), []);
});

test('a beat event keeps only its stage fields, and a beat without any gives no event', () => {
  const line = Line.of(NINA, { id: '03', chapter: Chapter.of(1), text: '[Oi] e [tchau].', pose: 'wave' });
  const beats = [{ frame: 4, changes: { expression: 'happy' } }, { frame: 9, changes: { lights: 'off', pose: 'point', highlight: { text: 'x' } } }];
  assert.deepEqual(stageEventsOf(line, beats), [{ frame: 9, changes: { lights: 'off' } }]);
});

test('a still track has the scene as its base and no events', () => {
  const scene: ScenarioScene = { type: 'scenario', background: { vector: 'field' }, characters: [] };
  assert.deepEqual(stillTrack(scene, 7), { base: scene, events: [], frame: 7 });
});
