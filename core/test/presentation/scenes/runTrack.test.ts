import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Placement } from '../../../src/domain/scenario/Placement.ts';
import type { ScenarioScene } from '../../../src/domain/script/Scene.ts';
import { StageFrames } from '../../../src/domain/stage/StageFrames.ts';
import type { StageTrack } from '../../../src/domain/stage/StageTrack.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';
import { runTrack } from '../../../src/presentation/scenes/scenario/stage/runTrack.ts';
import { anchorsFor } from '../../../src/presentation/scenes/scenario/stage/stageAnchors.ts';
import { animalBodyOf, bodiesFor } from '../../../src/presentation/scenes/scenario/stage/stageBodies.ts';
import { FakeSceneLibrary } from '../../doubles/FakeSceneLibrary.ts';

// The stage plans a run from the track the scene gets (`SceneRuns` puts the line ends in it): they must reach
// `StageFrames`, or a contact lasts to the run's end instead of its line's.
const WIDE = AspectRatio.of('16:9');
const BASE: ScenarioScene = { type: 'scenario', background: { vector: 'field' }, characters: [{ character: 'nina', position: 'left' }, { character: 'teo', position: 'right' }] };
const CAST = [{ id: 'nina', rig: 'gizzy', parameters: {} }, { id: 'teo', rig: 'gizzy', parameters: {} }];
const STAGE: StageTrack = { base: BASE, events: [{ frame: 0, changes: { touch: { by: 'nina', target: 'teo', kind: 'touch' } } }], poses: [], ends: [100, 200], frame: 30 };
const STILL = { scene: BASE, poses: '[]' };

test('the run\'s track keeps its base, events, poses and line ends', () => {
  const track = runTrack(STAGE, STILL);
  assert.equal(track.base, BASE);
  assert.equal(track.events, STAGE.events);
  assert.deepEqual(track.ends, [100, 200]);
});

test('without a run track the scene stands as set, in the poses given, with no line ends', () => {
  assert.deepEqual(runTrack(undefined, { scene: BASE, poses: '[{"frame":0,"character":"nina","pose":"wave"}]' }), { base: BASE, events: [], poses: [{ frame: 0, character: 'nina', pose: 'wave' }] });
});

test('a touch on a line that is not the last ends at that line\'s end, not the run\'s', () => {
  const spots = Placement.for(BASE.characters, WIDE);
  const context = { aspect: WIDE, motion: 'standard' as const, facts: new FakeSceneLibrary(), anchorOf: anchorsFor(spots, CAST), bodyOf: bodiesFor(spots, CAST), animalBodyOf };
  const [window] = StageFrames.of(runTrack(STAGE, STILL), context).contacts();
  assert.equal(window!.end, 100);
});
