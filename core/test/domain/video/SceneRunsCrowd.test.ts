import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scenarioBoxes } from '../../../src/domain/layout/scenarioLayout.ts';
import type { ScenarioScene, Scene } from '../../../src/domain/script/Scene.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';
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

test('a mood-only beat eases from the crowd before, and the crowd keeps its preset', () => {
  const short = props([
    segment({ lineId: '1', start: 0, totalDuration: 60, scene: FESTIVAL, sceneKey: 0, beats: [{ frame: 30, changes: { crowd: { mood: 'cheering' } } }] }),
  ]);
  const shortClock = VideoClock.of(short.totalFrames);
  const shortRuns = SceneRuns.of(short, shortClock);
  const [only] = shortRuns.each();
  const now = shortRuns.sceneAt(only!, shortClock.toVideo(36) - only!.from);
  assert.deepEqual(now.scene.type === 'scenario' && now.scene.crowd, CHEERING);
  assert.deepEqual(now.crowdShift, { from: SAD, seconds: 6 / 30 });
});

test('a crowd that had no preset before the beat is no "before": the new crowd eases from its calm pose', () => {
  const orphan = props([
    segment({ lineId: '1', start: 0, totalDuration: 60, scene: { ...FESTIVAL, crowd: undefined }, sceneKey: 0,
      beats: [{ frame: 10, changes: { crowd: { mood: 'sad' } } }, { frame: 30, changes: { crowd: CHEERING } }] }),
  ]);
  const orphanClock = VideoClock.of(orphan.totalFrames);
  const orphanRuns = SceneRuns.of(orphan, orphanClock);
  const [only] = orphanRuns.each();
  assert.deepEqual(orphanRuns.sceneAt(only!, orphanClock.toVideo(36) - only!.from).crowdShift, { seconds: 6 / 30 });
});

test('the crowd keeps clear of every HUD and big text the run ever shows, from its first frame (computed once per run)', () => {
  const HIGHLIGHT = { text: 'ATCHIM!' };
  const texts = props([
    segment({ lineId: '1', start: 0, totalDuration: 60, scene: FESTIVAL, sceneKey: 0, beats: [{ frame: 40, changes: { highlight: HIGHLIGHT } }] }),
  ], { width: 1920, height: 1080 });
  const textsClock = VideoClock.of(texts.totalFrames);
  const textsRuns = SceneRuns.of(texts, textsClock);
  const [only] = textsRuns.each();
  const first = textsRuns.sceneAt(only!, 0).crowdClear;
  const aspect = AspectRatio.HORIZONTAL;
  const later = { ...FESTIVAL, highlight: HIGHLIGHT } as ScenarioScene;
  assert.ok(first !== undefined);
  assert.equal(textsRuns.sceneAt(only!, 50).crowdClear, first, 'the same list every frame');
  for (const box of scenarioBoxes(later, aspect).rectangles()) assert.ok(first.some((kept) => JSON.stringify(kept) === JSON.stringify(box)), JSON.stringify(box));
});

test('a run without a crowd has no keep-clear list', () => {
  assert.equal(Object.hasOwn(runs.sceneAt(run!, 0), 'crowdClear'), true);
  const plain = props([segment({ start: 0, totalDuration: 60, scene: { ...FESTIVAL, crowd: undefined }, sceneKey: 0 })]);
  const plainClock = VideoClock.of(plain.totalFrames);
  const [alone] = SceneRuns.of(plain, plainClock).each();
  assert.equal(Object.hasOwn(SceneRuns.of(plain, plainClock).sceneAt(alone!, 10), 'crowdClear'), false);
});
