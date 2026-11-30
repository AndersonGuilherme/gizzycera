import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Placement } from '../../../src/domain/scenario/Placement.ts';
import type { ScenarioScene } from '../../../src/domain/script/Scene.ts';
import type { StageChanges } from '../../../src/domain/script/StageElements.ts';
import { joinedPlans } from '../../../src/domain/stage/contactJoins.ts';
import type { ContactPlan } from '../../../src/domain/stage/contactWindows.ts';
import { StageFrames } from '../../../src/domain/stage/StageFrames.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';
import { anchorsFor } from '../../../src/presentation/scenes/scenario/stage/stageAnchors.ts';
import { animalBodyOf, bodiesFor } from '../../../src/presentation/scenes/scenario/stage/stageBodies.ts';
import { FakeSceneLibrary } from '../../doubles/FakeSceneLibrary.ts';

// Final review: a touch or hug the next line repeats (same actor, target, prop and anchor) goes on in one window: the hand
// stays on across the line boundary, the target's expression holds, and a hug does not step apart and back in.
const WIDE = AspectRatio.of('16:9');
const CAST = [{ id: 'nina', rig: 'gizzy', parameters: {} }, { id: 'teo', rig: 'gizzy', parameters: {} }];
const ENDS = [120, 240, 360];
const BOUNDARY = ENDS[0]!;

function framesOf(first: StageChanges, second: StageChanges): StageFrames {
  const characters = [{ character: 'nina', position: { x: 0.42, y: 0.76 } }, { character: 'teo', position: { x: 0.58, y: 0.76 } }];
  const base: ScenarioScene = { type: 'scenario', background: { vector: 'field' }, characters };
  const spots = Placement.for(base.characters, WIDE);
  const context = { aspect: WIDE, motion: 'standard' as const, facts: new FakeSceneLibrary(), anchorOf: anchorsFor(spots, CAST), bodyOf: bodiesFor(spots, CAST), animalBodyOf };
  return StageFrames.of({ base, events: [{ frame: 0, changes: first }, { frame: BOUNDARY, changes: second }], ends: ENDS }, context);
}

const blendsOf = (frames: StageFrames, character: string, frame: number): number[] =>
  (frames.at(frame).reaches.find((reach) => reach.character === character)?.arms ?? []).map(({ blend }) => blend);
const expressionOf = (frames: StageFrames, frame: number) => frames.at(frame).responses.find(({ id }) => id === 'teo')?.expression;
const AROUND = Array.from({ length: 40 }, (_empty, index) => BOUNDARY - 20 + index);

for (const kind of ['tickle', 'pat'] as const) {
  test(`a ${kind} on two lines in a row keeps the hand on across the boundary, one window to the second line's end`, () => {
    const touch: StageChanges = { touch: { by: 'nina', target: 'teo', kind } };
    const frames = framesOf(touch, touch);
    const windows = frames.contacts();
    assert.equal(windows.length, 1);
    assert.equal(windows[0]!.end, ENDS[1]);
    for (const frame of AROUND) assert.deepEqual(blendsOf(frames, 'nina', frame), [1], `blend at ${frame}`);
    const expressions = new Set(AROUND.map((frame) => expressionOf(frames, frame)));
    assert.equal(expressions.size, 1, `expressions ${[...expressions]}`);
    assert.notEqual([...expressions][0], undefined);
  });
}

test('a hug on two lines in a row holds across the boundary: both arms stay on and the front one does not step back', () => {
  const hug: StageChanges = { hug: { between: ['nina', 'teo'] } };
  const frames = framesOf(hug, hug);
  assert.deepEqual(frames.contacts().map(({ actor, end }) => [actor, end]), [['nina', ENDS[1]], ['teo', ENDS[1]]]);
  for (const frame of AROUND) assert.deepEqual(blendsOf(frames, 'nina', frame), [1, 1], `nina's arms at ${frame}`);
  for (const frame of AROUND) assert.deepEqual(blendsOf(frames, 'teo', frame), [1, 1], `teo's arms at ${frame}`);
  assert.ok(frames.moves().every(({ start }) => start < BOUNDARY - 20 || start >= ENDS[1]!), `moves at ${frames.moves().map(({ start }) => start)}`);
});

const plan = (frame: number, extra: Partial<ContactPlan> = {}): ContactPlan =>
  ({ kind: 'tickle', actor: 'nina', target: 'teo', anchor: 'belly', arm: 'right', side: 1, frame, arrival: frame, ...extra });

test('joined: same contact from the next line extends the earlier one; another reaction, prop, anchor or a later line does not', () => {
  assert.deepEqual(joinedPlans([plan(0), plan(120), plan(240)], ENDS), [{ ...plan(0), until: 360 }]);
  assert.deepEqual(joinedPlans([plan(0, { reaction: { expression: 'happy' } }), plan(120)], ENDS), [{ ...plan(0, { reaction: { expression: 'happy' } }), until: 240 }]);
  for (const other of [{ reaction: { expression: 'worried' as const } }, { with: 'flower' }, { anchor: 'nose' as const }, { kind: 'poke' as const }, { target: 'bia' }]) {
    assert.equal(joinedPlans([plan(0, { reaction: { expression: 'happy' } }), plan(120, { reaction: { expression: 'happy' }, ...other })], ENDS).length, 2, JSON.stringify(other));
  }
  const happy = (frame: number) => plan(frame, { reaction: { expression: 'happy', body: 'giggle' } });
  assert.deepEqual(joinedPlans([happy(0), happy(120)], ENDS), [{ ...happy(0), until: 240 }], 'the same reaction, written again');
  assert.equal(joinedPlans([plan(0), plan(240)], ENDS).length, 2, 'a line in between');
  assert.equal(joinedPlans([plan(120), plan(0)], ENDS).length, 2, 'an earlier event never joins a later one');
  assert.equal(joinedPlans([plan(0, { kind: 'high-five', hold: 24 }), plan(120, { kind: 'high-five', hold: 24 })], ENDS).length, 2);
  assert.equal(joinedPlans([plan(0, { kind: 'hold-hands', until: 120 }), plan(120, { kind: 'hold-hands' })], ENDS).length, 2);
});
