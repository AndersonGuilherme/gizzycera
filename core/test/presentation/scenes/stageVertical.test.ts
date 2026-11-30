import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Placement } from '../../../src/domain/scenario/Placement.ts';
import type { Point } from '../../../src/domain/script/SceneElements.ts';
import type { ScenarioScene } from '../../../src/domain/script/Scene.ts';
import type { StageChanges } from '../../../src/domain/script/StageElements.ts';
import { StageFrames } from '../../../src/domain/stage/StageFrames.ts';
import { fastSteps } from '../../../src/domain/stage/stageSpeeds.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';
import { Frame } from '../../../src/domain/values/Time.ts';
import { previewState } from '../../../src/presentation/remotion/previewState.ts';
import { anchorsFor } from '../../../src/presentation/scenes/scenario/stage/stageAnchors.ts';
import { animalBodyOf, bodiesFor } from '../../../src/presentation/scenes/scenario/stage/stageBodies.ts';
import { drawnFigures } from '../../../src/presentation/scenes/scenario/stage/stageFigures.ts';
import { FakeSceneLibrary } from '../../doubles/FakeSceneLibrary.ts';
import { drawnHand } from '../../support/drawnReach.ts';

// Task 11 on the real rigs: in 9:16 a pair the scene's line declares stands side by side, and its interaction plays
// there as it does in 16:9 (the hug walks in), with the hands under the W5 cap of the narrower frame.
const TALL = AspectRatio.of('9:16');
const CAP = (0.6 * 1080) / 30;
const CAST = [{ id: 'nina', rig: 'gizzy', parameters: {} }, { id: 'teo', rig: 'gizzy', parameters: {} }];
const INTERACTIONS: Readonly<Record<string, StageChanges>> = {
  tickle: { touch: { by: 'nina', target: 'teo', kind: 'tickle' } },
  'high-five': { highFive: { between: ['nina', 'teo'] } },
  hug: { hug: { between: ['nina', 'teo'] } },
};

function runOf(changes: StageChanges) {
  const characters = [{ character: 'nina', position: 'left' as const }, { character: 'teo', position: 'right' as const }];
  const base: ScenarioScene = { type: 'scenario', background: { vector: 'field' }, characters, together: [['nina', 'teo']] };
  const spots = Placement.for(base.characters, TALL, base.together);
  const context = { aspect: TALL, motion: 'standard' as const, facts: new FakeSceneLibrary(), anchorOf: anchorsFor(spots, CAST), bodyOf: bodiesFor(spots, CAST), animalBodyOf };
  const frames = StageFrames.of({ base, events: [{ frame: 0, changes }], ends: [150, 300] }, context);
  const handAt = (frame: number) => {
    const figures = drawnFigures(spots, frames.at(frame), { stateOf: (id) => previewState(id, {}, Frame.of(frame)), cast: CAST });
    return drawnHand(figures.find(({ spot }) => spot.character === 'nina')!);
  };
  return { frames, handAt };
}
const distance = (one: Point, other: Point) => Math.hypot(one.x - other.x, one.y - other.y);

for (const [label, changes] of Object.entries(INTERACTIONS)) {
  test(`9:16 ${label}: Nina walks in from the left place and both windows are planned`, () => {
    const { frames } = runOf(changes);
    const move = frames.moves()[0]!;
    assert.equal(move.who, 'nina');
    const feet = frames.feet(move.start + move.frames).get('nina')!;
    assert.ok(feet.x > 0.3 * 1080 + 1, `Nina stays at x ${feet.x}`);
    assert.ok(frames.contacts().length >= 1);
    assert.deepEqual(fastSteps(frames, { aspect: TALL, motion: 'standard', until: 200 }), []);
  });

  test(`9:16 ${label}: Nina's hand moves under the W5 cap of the narrow frame`, () => {
    const { handAt } = runOf(changes);
    const path = Array.from({ length: 150 }, (_empty, frame) => handAt(frame));
    const fastest = Math.max(...path.slice(1).map((hand, index) => distance(hand, path[index]!)));
    assert.ok(fastest <= CAP, `fastest step ${fastest.toFixed(1)} px > ${CAP}`);
  });
}
