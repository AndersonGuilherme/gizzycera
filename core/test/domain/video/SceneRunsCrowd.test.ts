import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Scene } from '../../../src/domain/script/Scene.ts';
import { SceneRuns } from '../../../src/domain/video/SceneRuns.ts';
import { VideoClock } from '../../../src/domain/video/VideoClock.ts';
import { props, segment } from './videoFixtures.ts';

const SAD = { preset: 'festival', mood: 'sad' } as const;
const CHEERING = { preset: 'festival', mood: 'cheering' } as const;
const FESTIVAL: Scene = { type: 'scenario', background: { vector: 'field' }, characters: [{ character: 'fofo', position: 'center' }], crowd: SAD };

// The sneeze line: the crowd cheers from its beat at frame 30; the next line inherits the cheer; a HUD beat at 50 changes
// another field (it must not restart the crowd's ease).
const VIDEO = props([
  segment({ lineId: '1', start: 0, totalDuration: 60, scene: FESTIVAL, sceneKey: 0, beats: [{ frame: 30, changes: { crowd: CHEERING } }, { frame: 50, changes: { hud: { fields: [] } } }] }),
  segment({ lineId: '2', start: 60, totalDuration: 40, scene: { ...FESTIVAL, crowd: CHEERING }, sceneKey: 0 }),
]);
const clock = VideoClock.of(VIDEO.totalFrames);
const runs = SceneRuns.of(VIDEO, clock);
const [run] = runs.each();
const at = (timelineFrame: number) => clock.toVideo(timelineFrame) - run!.from;

test('before any crowd beat, the scene on screen has no crowd shift (old props keep their shape)', () => {
  assert.equal(runs.sceneAt(run!, at(10)).crowdShift, undefined);
  assert.equal(Object.hasOwn(runs.sceneAt(run!, at(10)), 'crowdShift'), false);
});

test('from the beat on, the shift holds the crowd before it and the seconds since', () => {
  const now = runs.sceneAt(run!, at(36));
  assert.deepEqual(now.scene.type === 'scenario' && now.scene.crowd, CHEERING);
  assert.deepEqual(now.crowdShift, { from: SAD, seconds: 6 / 30 });
});

test('another field changing later does not restart the crowd ease, and the next line carries on counting', () => {
  assert.deepEqual(runs.sceneAt(run!, at(55)).crowdShift, { from: SAD, seconds: 25 / 30 });
  assert.deepEqual(runs.sceneAt(run!, at(80)).crowdShift, { from: SAD, seconds: 50 / 30 });
});

test('a scene without a crowd never gets a shift', () => {
  const plain = props([segment({ start: 0, totalDuration: 60, scene: { ...FESTIVAL, crowd: undefined }, sceneKey: 0, beats: [{ frame: 10, changes: { hud: { fields: [] } } }] })]);
  const plainClock = VideoClock.of(plain.totalFrames);
  const [only] = SceneRuns.of(plain, plainClock).each();
  assert.equal(SceneRuns.of(plain, plainClock).sceneAt(only!, 40).crowdShift, undefined);
});
