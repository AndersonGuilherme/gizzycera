import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Pose } from '../../../src/domain/cast/PoseAndExpression.ts';
import type { ScenarioScene } from '../../../src/domain/script/Scene.ts';
import { Postures, type PoseChange } from '../../../src/domain/stage/Postures.ts';
import { StageFrames } from '../../../src/domain/stage/StageFrames.ts';
import type { StageEventJson } from '../../../src/domain/stage/StageEvents.ts';
import type { AnchorResolver, StageContext } from '../../../src/domain/stage/StageView.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';
import { FakeSceneLibrary } from '../../doubles/FakeSceneLibrary.ts';

// Fix round 1 (Task 10): a hand depends on the pose at each frame; the run is planned once, and nothing in flight jumps
// when its holder's pose or pointing changes (spec §7 per-frame caps).
const WIDE = AspectRatio.of('16:9');
const FEET = { nina: { x: 576, y: 820 }, pino: { x: 1344, y: 820 } } as const;
// Each pose puts the hand somewhere else (rig units would do the same, mirrored by the side the character faces).
const REACH: Readonly<Partial<Record<Pose, { x: number; y: number }>>> = { neutral: { x: 60, y: -260 }, celebrate: { x: 90, y: -620 }, think: { x: 20, y: -470 }, point: { x: 200, y: -430 } };
const OWN_SIDE = { nina: 1, pino: -1 } as const;
const HANDS: AnchorResolver = (character, _anchor, posture) => {
  const feet = FEET[character as keyof typeof FEET];
  if (feet === undefined) return undefined;
  const reach = REACH[posture.pose] ?? REACH.neutral!;
  const side = posture.side ?? OWN_SIDE[character as keyof typeof OWN_SIDE];
  return { x: feet.x + reach.x * side, y: feet.y + reach.y };
};
const context: StageContext = { aspect: WIDE, motion: 'standard', facts: new FakeSceneLibrary(), anchorOf: HANDS };
const BASE: ScenarioScene = {
  type: 'scenario', background: { vector: 'field' }, characters: [{ character: 'nina', position: 'left' }, { character: 'pino', position: 'right' }],
  props: [{ prop: 'ball', id: 'held', at: { of: 'nina' } }, { prop: 'ball', id: 'floor', position: 'center' }],
};
const CAP = { travel: (0.6 * 1920) / 30, throw: (1.0 * 1920) / 30 };
const frames = (events: StageEventJson[], poses: PoseChange[]) => StageFrames.of({ base: BASE, events, poses }, context);
const groundOf = (track: StageFrames, id: string, frame: number) => track.at(frame).props.find((prop) => prop.id === id)!.ground;
const gripOf = (track: StageFrames, id: string, frame: number) => {
  const prop = track.at(frame).props.find((item) => item.id === id)!;
  return { x: prop.ground.x, y: prop.ground.y - prop.height / 2 };
};
/** The longest step of `id` from one frame to the next while one of its moves runs. */
function longestFlightStep(track: StageFrames, id: string): number {
  const moves = track.moves().filter(({ who }) => who === id);
  const flying = (frame: number) => moves.some(({ start, frames: length }) => start <= frame && frame + 1 <= start + length);
  const until = Math.max(...moves.map(({ start, frames: length }) => start + length));
  const steps = Array.from({ length: until }, (_empty, frame) => {
    if (!flying(frame)) return 0;
    const [before, after] = [groundOf(track, id, frame), groundOf(track, id, frame + 1)];
    return Math.hypot(after.x - before.x, after.y - before.y);
  });
  return Math.max(...steps);
}
const near = (actual: { x: number; y: number }, expected: { x: number; y: number }, label: string) =>
  assert.ok(Math.hypot(actual.x - expected.x, actual.y - expected.y) < 1e-6, `${label}: ${JSON.stringify(actual)} ≠ ${JSON.stringify(expected)}`);

test('postures: the pose a line or beat gives, pointing over it, and every frame where one changes', () => {
  const postures = Postures.of([{ frame: 10, character: 'nina', pose: 'think' }, { frame: 0, character: 'nina', pose: 'neutral' }])
    .withPointing([{ character: 'nina', side: -1, start: 20 }]);
  assert.deepEqual([postures.at('nina', 5), postures.at('nina', 12), postures.at('nina', 25), postures.at('nina', 80)],
    [{ pose: 'neutral' }, { pose: 'think' }, { pose: 'point', side: -1 }, { pose: 'think' }]);
  assert.deepEqual(postures.at('pino', 5), { pose: 'neutral' });
  assert.deepEqual(Postures.of([{ frame: 30, character: 'nina', pose: 'think' }]).at('nina', 0), { pose: 'think' });
  assert.deepEqual(postures.turns(), [{ frame: 10, character: 'nina' }, { frame: 20, character: 'nina' }, { frame: 80, character: 'nina' }]);
});

test('a steady held prop sits in the hand of the pose at each frame (it changes with the pose, as the rig does)', () => {
  const track = frames([], [{ frame: 0, character: 'nina', pose: 'neutral' }, { frame: 10, character: 'nina', pose: 'celebrate' }]);
  near(gripOf(track, 'held', 9), HANDS('nina', 'hand', { pose: 'neutral' })!, 'before');
  near(gripOf(track, 'held', 10), HANDS('nina', 'hand', { pose: 'celebrate' })!, 'after');
});

test('a throw leaves from the hand at its frame and does not jump when the thrower changes pose mid-flight', () => {
  for (const at of [5, 10, 20]) {
    const track = frames([{ frame: 0, changes: { throw: { character: 'nina', prop: 'held', to: 'far-right' } } }], [{ frame: at, character: 'nina', pose: 'celebrate' }, { frame: 0, character: 'nina', pose: 'neutral' }]);
    near(gripOf(track, 'held', 0), HANDS('nina', 'hand', { pose: 'neutral' })!, `start@${at}`);
    assert.ok(longestFlightStep(track, 'held') <= CAP.throw + 1e-6, `pose change at ${at}`);
  }
});

test('a throw does not jump when the thrower points mid-flight', () => {
  const track = frames([
    { frame: 0, changes: { throw: { character: 'nina', prop: 'held', to: 'far-right' } } },
    { frame: 8, changes: { point: { character: 'nina', at: 'far-left' } } },
  ], []);
  assert.ok(longestFlightStep(track, 'held') <= CAP.throw + 1e-6);
});

test('a give follows the receiver\'s hand when it changes pose mid-flight, under the cap, and lands in the new hand', () => {
  for (const at of [5, 15]) {
    const track = frames([{ frame: 0, changes: { give: { from: 'nina', to: 'pino', prop: 'held' } } }], [{ frame: at, character: 'pino', pose: 'celebrate' }]);
    const poses = [{ frame: at, character: 'pino', pose: 'celebrate' as const }, { frame: 0, character: 'pino', pose: 'neutral' as const }];
    const posed = frames([{ frame: 0, changes: { give: { from: 'nina', to: 'pino', prop: 'held' } } }], poses);
    [track, posed].forEach((run) => {
      assert.ok(longestFlightStep(run, 'held') <= CAP.travel + 1e-6, `pose change at ${at}`);
      const end = Math.max(...run.moves().map(({ start, frames: length }) => start + length));
      near(gripOf(run, 'held', end + 1), HANDS('pino', 'hand', { pose: 'celebrate' })!, `lands@${at}`);
    });
  }
});

test('a hold easing into the hand follows the holder\'s pose change and its pointing, under the cap', () => {
  const holding = (poses: PoseChange[], more: StageEventJson[] = []) =>
    frames([{ frame: 0, changes: { hold: { character: 'nina', prop: 'floor' } } }, ...more], poses);
  const posed = holding([{ frame: 0, character: 'nina', pose: 'neutral' }, { frame: 12, character: 'nina', pose: 'think' }]);
  assert.ok(longestFlightStep(posed, 'floor') <= CAP.travel + 1e-6);
  const end = Math.max(...posed.moves().map(({ start, frames: length }) => start + length));
  near(gripOf(posed, 'floor', end + 1), HANDS('nina', 'hand', { pose: 'think' })!, 'lands in the thinking hand');
  const pointing = holding([], [{ frame: 6, changes: { point: { character: 'nina', at: 'far-left' } } }]);
  assert.ok(longestFlightStep(pointing, 'floor') <= CAP.travel + 1e-6);
  assert.deepEqual(pointing.at(10).pointing, [{ character: 'nina', side: -1 }]);
});
