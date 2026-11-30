import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { ShotJson } from '../../../src/domain/shot/ShotType.ts';
import { ShotTrack } from '../../../src/domain/video/ShotTrack.ts';
import { props, segment } from './videoFixtures.ts';

const shot = (from: number, sceneKey: number, zoom: number): ShotJson => ({ from, sceneKey, type: zoom === 1 ? 'wide' : 'close', framing: { zoom, x: 0, y: 0 } });
const RUNS = [segment({ start: 0, totalDuration: 100, sceneKey: 0 }), segment({ lineId: '2', start: 100, totalDuration: 100, sceneKey: 1 })];
const track = (shots?: ShotJson[]) => ShotTrack.of(props(RUNS, shots === undefined ? {} : { shots }));

test('a video without shots has no shot in any frame', () => {
  assert.equal(track().at(0, 0), undefined);
  assert.equal(track().at(1, 150), undefined);
});

test('a frame before the first shot of its run has no shot', () => {
  assert.equal(track([shot(10, 0, 2)]).at(0, 9), undefined);
});

test('the shot starts on its exact frame and holds until the next one', () => {
  const shots = track([shot(0, 0, 1), shot(40, 0, 2), shot(70, 0, 1.5)]);
  assert.deepEqual(shots.at(0, 40), { zoom: 2, x: 0, y: 0, rotation: 0 });
  assert.deepEqual(shots.at(0, 69), { zoom: 2, x: 0, y: 0, rotation: 0 });
  assert.deepEqual(shots.at(0, 70), { zoom: 1.5, x: 0, y: 0, rotation: 0 });
});

test("a run never shows another run's shot", () => {
  const shots = track([shot(0, 0, 1), shot(60, 0, 2), shot(130, 1, 1.7)]);
  assert.equal(shots.at(1, 110), undefined, 'run 2 before its first shot');
  assert.deepEqual(shots.at(1, 130), { zoom: 1.7, x: 0, y: 0, rotation: 0 });
  assert.deepEqual(shots.at(0, 150), { zoom: 2, x: 0, y: 0, rotation: 0 }, 'run 1 in its tail keeps its last shot');
});

test('a scene key with no shots has none', () => {
  assert.equal(track([shot(0, 0, 2)]).at(1, 150), undefined);
});
