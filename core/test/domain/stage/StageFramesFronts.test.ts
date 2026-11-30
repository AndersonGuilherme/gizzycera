import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Placement } from '../../../src/domain/scenario/Placement.ts';
import type { ScenarioScene } from '../../../src/domain/script/Scene.ts';
import { StageFrames } from '../../../src/domain/stage/StageFrames.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';
import { anchorsFor } from '../../../src/presentation/scenes/scenario/stage/stageAnchors.ts';
import { animalBodyOf, bodiesFor } from '../../../src/presentation/scenes/scenario/stage/stageBodies.ts';
import { FakeSceneLibrary } from '../../doubles/FakeSceneLibrary.ts';

// Final review: an actor touching two targets in one run is layered behind the one it touches at that frame (the window
// active then; between them the last one that ended; before any, the next one).
const WIDE = AspectRatio.of('16:9');
const CAST = [{ id: 'nina', rig: 'gizzy', parameters: {} }, { id: 'teo', rig: 'gizzy', parameters: {} }, { id: 'bia', rig: 'gizzy', parameters: {} }];
const ENDS = [120, 240, 360];

function framesOf(): StageFrames {
  const characters = [{ character: 'teo', position: { x: 0.34, y: 0.76 } }, { character: 'nina', position: { x: 0.5, y: 0.76 } }, { character: 'bia', position: { x: 0.66, y: 0.76 } }];
  const base: ScenarioScene = { type: 'scenario', background: { vector: 'field' }, characters };
  const spots = Placement.for(base.characters, WIDE);
  const context = { aspect: WIDE, motion: 'standard' as const, facts: new FakeSceneLibrary(), anchorOf: anchorsFor(spots, CAST), bodyOf: bodiesFor(spots, CAST), animalBodyOf };
  const events = [{ frame: 10, changes: { touch: { by: 'nina', target: 'teo', kind: 'pat' as const } } }, { frame: 240, changes: { touch: { by: 'nina', target: 'bia', kind: 'pat' as const } } }];
  return StageFrames.of({ base, events, ends: ENDS }, context);
}

const frontOf = (frames: StageFrames, frame: number) => frames.at(frame).fronts.filter(({ character }) => character === 'nina').map(({ target }) => target);

test('an actor touching two targets in turn is layered behind the one it touches now', () => {
  const frames = framesOf();
  assert.deepEqual(frames.contacts().map(({ target }) => target), ['teo', 'bia']);
  assert.deepEqual(frontOf(frames, 0), ['teo'], 'before any: the next one');
  assert.deepEqual(frontOf(frames, 60), ['teo'], 'touching teo');
  assert.deepEqual(frontOf(frames, 200), ['teo'], 'between them: the last one that ended');
  assert.deepEqual(frontOf(frames, 300), ['bia'], 'touching bia');
});
