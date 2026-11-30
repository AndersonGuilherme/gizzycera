import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SceneRuns } from '../../../src/domain/video/SceneRuns.ts';
import { VideoClock } from '../../../src/domain/video/VideoClock.ts';
import type { Scene } from '../../../src/domain/script/Scene.ts';
import { props, segment } from './videoFixtures.ts';

const card: Scene = { type: 'card', variant: 'summary', title: 'Resumo', items: ['a', 'b', 'c'], shown: 1 };
const title: Scene = { type: 'title', overline: 'Aula 1', title: 'Olá' };

// Two lines on the card (one scene) and a third that opens the title scene.
const three = props([
  segment({ lineId: '1', start: 0, totalDuration: 50, scene: card, sceneKey: 0, beats: [{ frame: 20, changes: { shown: 2 } }] }),
  segment({ lineId: '2', start: 50, totalDuration: 60, scene: { ...card, shown: 2 }, sceneKey: 0, beats: [{ frame: 10, changes: { expression: 'happy' } }, { frame: 30, changes: { shown: 3 } }] }),
  segment({ lineId: '3', start: 110, totalDuration: 40, scene: title, sceneKey: 1 }),
]);
const runs = () => SceneRuns.of(three, VideoClock.of(three.totalFrames));

test('consecutive segments with the same scene key are one run; the first takes the lead-in, the last the tail', () => {
  assert.deepEqual(runs().each().map(({ key, from, duration }) => ({ key, from, duration })), [
    { key: 0, from: 0, duration: 15 + 110 },
    { key: 1, from: 125, duration: 40 + 30 },
  ]);
});
test('the scene on screen gets the beats of the current segment up to the frame', () => {
  const [first] = runs().each();
  assert.deepEqual(runs().sceneAt(first!, 15 + 19).scene, card);
  assert.deepEqual(runs().sceneAt(first!, 15 + 20).scene, { ...card, shown: 2 });
  assert.deepEqual(runs().sceneAt(first!, 15 + 50 + 29).scene, { ...card, shown: 2 });
  assert.deepEqual(runs().sceneAt(first!, 15 + 50 + 30).scene, { ...card, shown: 3 });
});
test('changedAt is the frame (from the run start) of the last beat that changed a scene field', () => {
  const [first, second] = runs().each();
  assert.equal(runs().sceneAt(first!, 10).changedAt, 0);
  assert.equal(runs().sceneAt(first!, 15 + 25).changedAt, 15 + 20);
  // a beat that only changes the expression is not a scene change
  assert.equal(runs().sceneAt(first!, 15 + 50 + 15).changedAt, 15 + 20);
  assert.equal(runs().sceneAt(first!, 15 + 50 + 40).changedAt, 15 + 50 + 30);
  assert.equal(runs().sceneAt(second!, 5).changedAt, 0);
});
test('progress goes from 0 at the run start to 1 at its last frame', () => {
  const [, second] = runs().each();
  assert.equal(runs().sceneAt(second!, 0).progress, 0);
  assert.equal(runs().sceneAt(second!, 69).progress, 1);
  assert.equal(runs().sceneAt(second!, 23).progress, 1 / 3);
});
test('a run frame gives the timeline frame, for the character states', () => {
  const [, second] = runs().each();
  assert.equal(runs().sceneAt(second!, 69).timelineFrame, 110 + 69);
});

test('the camera clock counts from the run start, or from the beat that changed the camera, to the end of the run', () => {
  const scenario: Scene = { type: 'scenario', background: { vector: 'village' }, characters: [], camera: { type: 'still' } };
  const shaking = props([
    segment({ lineId: '1', start: 0, totalDuration: 60, scene: scenario, sceneKey: 0, beats: [{ frame: 10, changes: { hud: { fields: [] } } }, { frame: 30, changes: { camera: { type: 'shake' } } }] }),
    segment({ lineId: '2', start: 60, totalDuration: 40, scene: { ...scenario, camera: { type: 'shake' } }, sceneKey: 0 }),
  ]);
  const run = SceneRuns.of(shaking, VideoClock.of(shaking.totalFrames));
  const [only] = run.each();
  const duration = only!.duration;
  assert.deepEqual(run.sceneAt(only!, 5).camera, { frame: 5, frames: duration });
  assert.deepEqual(run.sceneAt(only!, 15 + 20).camera, { frame: 35, frames: duration }, 'a HUD beat does not restart the camera');
  assert.deepEqual(run.sceneAt(only!, 15 + 31).camera, { frame: 1, frames: duration - 45 });
  assert.deepEqual(run.sceneAt(only!, 15 + 70).camera, { frame: 40, frames: duration - 45 }, 'the next line inherits the shake, it does not shake again');
});

const FIELD: Scene = { type: 'scenario', background: { vector: 'field' }, characters: [{ character: 'ana', position: 'left' }] };
const SECOND_START = 50;
// Two segments on the same scene key; the second has an event at its frame 5.
const VIDEO_WITH_EVENTS = props([
  segment({ lineId: '1', start: 0, totalDuration: 50, scene: FIELD, sceneKey: 0, events: [] }),
  segment({ lineId: '2', start: SECOND_START, totalDuration: 40, scene: FIELD, sceneKey: 0, events: [{ frame: 5, changes: { lights: 'off' } }] }),
]);
// Props from before this phase: segments without `events`.
const OLD_VIDEO = props([segment({ lineId: '1', start: 0, totalDuration: 50, scene: FIELD, sceneKey: 0 })]);

test('a run gathers its segments\' events in run frames; old segments without events give none', () => {
  const clock = VideoClock.of(VIDEO_WITH_EVENTS.totalFrames);
  const [run] = SceneRuns.of(VIDEO_WITH_EVENTS, clock).each();
  const onScreen = SceneRuns.of(VIDEO_WITH_EVENTS, clock).sceneAt(run!, 0);
  assert.deepEqual(onScreen.stage?.events, [{ frame: clock.toVideo(SECOND_START + 5) - run!.from, changes: { lights: 'off' } }]);
  const oldClock = VideoClock.of(OLD_VIDEO.totalFrames);
  const [oldRun] = SceneRuns.of(OLD_VIDEO, oldClock).each();
  assert.deepEqual(SceneRuns.of(OLD_VIDEO, oldClock).sceneAt(oldRun!, 0).stage?.events, []);
});

test('the stage track starts from the first segment scene and counts frames from the run start', () => {
  const clock = VideoClock.of(VIDEO_WITH_EVENTS.totalFrames);
  const [run] = SceneRuns.of(VIDEO_WITH_EVENTS, clock).each();
  const stage = SceneRuns.of(VIDEO_WITH_EVENTS, clock).sceneAt(run!, 33).stage;
  assert.deepEqual(stage?.base, FIELD);
  assert.equal(stage?.frame, 33);
});

test('a lesson run has no stage track', () => {
  const [first] = runs().each();
  assert.equal(runs().sceneAt(first!, 0).stage, undefined);
});

// Fix round 1 (Task 10): the stage knows each character's pose over the run (a held prop sits in the hand of that pose).
test('the stage track carries the poses of each segment\'s characters and the speaker\'s pose beats, in run frames', () => {
  const posed = props([
    segment({ lineId: '1', speaker: 'ana', start: 0, totalDuration: 50, scene: FIELD, sceneKey: 0, events: [],
      states: { ana: { pose: 'explain', expression: 'happy', look: 'camera' }, bia: { pose: 'think', expression: 'neutral', look: 'other' } },
      beats: [{ frame: 20, changes: { pose: 'point' } }] }),
    segment({ lineId: '2', speaker: 'bia', start: SECOND_START, totalDuration: 40, scene: FIELD, sceneKey: 0, events: [],
      states: { ana: { pose: 'neutral', expression: 'happy', look: 'other' }, bia: { pose: 'wave', expression: 'happy', look: 'camera' } } }),
  ]);
  const clock = VideoClock.of(posed.totalFrames);
  const runsOf = SceneRuns.of(posed, clock);
  const [run] = runsOf.each();
  const at = (frame: number) => clock.toVideo(frame) - run!.from;
  const stage = runsOf.sceneAt(run!, 3).stage!;
  assert.deepEqual(stage.poses, [
    { frame: at(0), character: 'ana', pose: 'explain' }, { frame: at(20), character: 'ana', pose: 'point' }, { frame: at(0), character: 'bia', pose: 'think' },
    { frame: at(SECOND_START), character: 'ana', pose: 'neutral' }, { frame: at(SECOND_START), character: 'bia', pose: 'wave' },
  ]);
  // the track is built once per run: every frame hands over the same base, events and poses
  const later = runsOf.sceneAt(run!, 60).stage!;
  assert.equal(later.events, stage.events); assert.equal(later.poses, stage.poses); assert.equal(later.frame, 60);
});

// Task 4 (character interactions): where each line of a scenario run ends, in run frames.
// Final review: only a run with a contact event carries the ends; a contact-free run keeps the track's earlier shape.
const VIDEO_WITH_TOUCH = props([
  segment({ lineId: '1', start: 0, totalDuration: 50, scene: FIELD, sceneKey: 0, events: [] }),
  segment({ lineId: '2', start: SECOND_START, totalDuration: 40, scene: FIELD, sceneKey: 0, events: [{ frame: 5, changes: { touch: { by: 'ana', target: 'bia', kind: 'pat' } } }] }),
]);

test('the stage track holds each line\'s end in run frames, and keeps its base, events and poses', () => {
  const clock = VideoClock.of(VIDEO_WITH_TOUCH.totalFrames);
  const [run] = SceneRuns.of(VIDEO_WITH_TOUCH, clock).each();
  const at = (frame: number) => clock.toVideo(frame) - run!.from;
  const stage = SceneRuns.of(VIDEO_WITH_TOUCH, clock).sceneAt(run!, 0).stage!;
  assert.deepEqual(stage.ends, [at(SECOND_START), at(SECOND_START + 40)]);
  assert.deepEqual(stage.base, FIELD);
  assert.deepEqual(stage.events, [{ frame: at(SECOND_START + 5), changes: { touch: { by: 'ana', target: 'bia', kind: 'pat' } } }]);
  assert.deepEqual(stage.poses, []);
});

test('a run without contacts has the track it had before contacts: no ends key', () => {
  const clock = VideoClock.of(VIDEO_WITH_EVENTS.totalFrames);
  const [run] = SceneRuns.of(VIDEO_WITH_EVENTS, clock).each();
  const at = (frame: number) => clock.toVideo(frame) - run!.from;
  const stage = SceneRuns.of(VIDEO_WITH_EVENTS, clock).sceneAt(run!, 0).stage!;
  assert.deepEqual(Object.keys(stage).sort(), ['base', 'events', 'frame', 'poses']);
  assert.equal(JSON.stringify(stage), JSON.stringify({ base: FIELD, events: [{ frame: at(SECOND_START + 5), changes: { lights: 'off' } }], poses: [], frame: 0 }));
});
