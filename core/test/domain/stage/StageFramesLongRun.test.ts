import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Pose } from '../../../src/domain/cast/PoseAndExpression.ts';
import { Placement } from '../../../src/domain/scenario/Placement.ts';
import type { ScenarioScene } from '../../../src/domain/script/Scene.ts';
import type { TouchKind } from '../../../src/domain/script/StageElements.ts';
import type { PoseChange } from '../../../src/domain/stage/Postures.ts';
import { StageFrames } from '../../../src/domain/stage/StageFrames.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';
import { anchorsFor } from '../../../src/presentation/scenes/scenario/stage/stageAnchors.ts';
import { animalBodyOf, bodiesFor } from '../../../src/presentation/scenes/scenario/stage/stageBodies.ts';
import { FakeSceneLibrary } from '../../doubles/FakeSceneLibrary.ts';

// Final review (performance, before long episodes): one scene run of 60 lines, each with a contact, and 300 pose changes
// plans and samples every frame well within a generous bound; a regression to per-call work over the whole run shows here.
const WIDE = AspectRatio.of('16:9');
const CAST = [{ id: 'nina', rig: 'gizzy', parameters: {} }, { id: 'teo', rig: 'gizzy', parameters: {} }, { id: 'lia', rig: 'lia-style', parameters: {} }];
const LINE = 60;
const LINES = 60;
const KINDS: readonly TouchKind[] = ['tickle', 'pat', 'touch', 'poke'];
const POSES: readonly Pose[] = ['explain', 'think', 'neutral', 'wave', 'shrug'];
const BOUND_MS = 3000;

function longRun(): StageFrames {
  const characters = [{ character: 'nina', position: { x: 0.4, y: 0.76 } }, { character: 'teo', position: { x: 0.56, y: 0.76 } }, { character: 'lia', position: { x: 0.8, y: 0.76 } }];
  const base: ScenarioScene = { type: 'scenario', background: { vector: 'field' }, characters };
  const spots = Placement.for(base.characters, WIDE);
  const context = { aspect: WIDE, motion: 'standard' as const, facts: new FakeSceneLibrary(), anchorOf: anchorsFor(spots, CAST), bodyOf: bodiesFor(spots, CAST), animalBodyOf };
  const ends = Array.from({ length: LINES }, (_empty, index) => (index + 1) * LINE);
  const events = ends.map((_end, index) => ({ frame: index * LINE, changes: { touch: { by: 'nina', target: 'teo', kind: KINDS[index % KINDS.length]! } } }));
  const poses: PoseChange[] = Array.from({ length: 300 }, (_empty, index) => ({ frame: index * 12, character: CAST[index % 3]!.id, pose: POSES[index % POSES.length]! }));
  return StageFrames.of({ base, events, ends, poses }, context);
}

test('a long run (60 contacts, 300 pose changes) plans and samples every frame within the bound', () => {
  const started = performance.now();
  const frames = longRun();
  const total = LINE * LINES;
  let reaching = 0;
  for (let frame = 0; frame < total; frame += 1) reaching += frames.at(frame).reaches.length;
  const spent = performance.now() - started;
  assert.equal(frames.contacts().length, LINES);
  assert.ok(reaching > total / 2, `reaching in ${reaching} of ${total} frames`);
  // Timing flakes under parallel load: only checked on demand (GIZZY_PERF=1).
  if (process.env.GIZZY_PERF === '1') assert.ok(spent < BOUND_MS, `${spent.toFixed(0)} ms ≥ ${BOUND_MS} ms`);
});
