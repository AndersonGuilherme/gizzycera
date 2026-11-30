import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Placement } from '../../../src/domain/scenario/Placement.ts';
import type { Point } from '../../../src/domain/script/SceneElements.ts';
import type { ScenarioScene } from '../../../src/domain/script/Scene.ts';
import { StageFrames } from '../../../src/domain/stage/StageFrames.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';
import { Frame } from '../../../src/domain/values/Time.ts';
import { previewState } from '../../../src/presentation/remotion/previewState.ts';
import { anchorsFor } from '../../../src/presentation/scenes/scenario/stage/stageAnchors.ts';
import { animalBodyOf, bodiesFor } from '../../../src/presentation/scenes/scenario/stage/stageBodies.ts';
import { drawnFigures } from '../../../src/presentation/scenes/scenario/stage/stageFigures.ts';
import { FakeSceneLibrary } from '../../doubles/FakeSceneLibrary.ts';
import { drawnAnchor, drawnHand } from '../../support/drawnReach.ts';

// Task 6 on the real rigs: the tickled one scrunches and giggles, and the hand stays on its flank while it bobs (the
// tickle's own ±4° swing aside: a frame and the one a 2 Hz period later put the hand at the same place on the flank, while
// the giggle, still easing in at the first, lifts the body by different amounts).
const WIDE = AspectRatio.of('16:9');
const CASTS = [
  ['a Gizzy', [{ id: 'nina', rig: 'gizzy', parameters: {} }, { id: 'teo', rig: 'gizzy', parameters: {} }]],
  ['a lia-style', [{ id: 'nina', rig: 'gizzy', parameters: {} }, { id: 'teo', rig: 'lia-style', parameters: {} }]],
] as const;
const distance = (one: Point, other: Point) => Math.hypot(one.x - other.x, one.y - other.y);

for (const [label, cast] of CASTS) {
  test(`${label} tickled scrunches and giggles, the tickling hand staying on its flank`, () => {
    const base: ScenarioScene = { type: 'scenario', background: { vector: 'field' }, characters: [{ character: 'nina', position: 'left' }, { character: 'teo', position: 'right' }] };
    const spots = Placement.for(base.characters, WIDE);
    const context = { aspect: WIDE, motion: 'standard' as const, facts: new FakeSceneLibrary(), anchorOf: anchorsFor(spots, cast), bodyOf: bodiesFor(spots, cast), animalBodyOf };
    const frames = StageFrames.of({ base, events: [{ frame: 0, changes: { touch: { by: 'nina', target: 'teo', kind: 'tickle' as const } } }], ends: [150, 300] }, context);
    const { reached } = frames.contacts()[0]!;
    const seen = [4, 19, 34, 7, 22].map((after) => {
      const frame = reached + after;
      const figures = drawnFigures(spots, frames.at(frame), { stateOf: (id) => previewState(id, {}, Frame.of(frame)), cast });
      const [nina, teo] = ['nina', 'teo'].map((id) => figures.find(({ spot }) => spot.character === id)!);
      assert.equal(teo!.state.expression(), 'scrunch');
      assert.equal(nina!.state.expression(), 'neutral', 'the actor keeps its face');
      const flank = drawnAnchor(teo!, 'belly', -0.6 * (teo!.rig!.bodyFor!(teo!.member!.parameters).width / 2));
      const hand = drawnHand(nina!);
      return { on: { x: hand.x - flank.x, y: hand.y - flank.y }, lift: teo!.state.bodyOffset().y - previewState('teo', {}, Frame.of(frame)).bodyOffset().y };
    });
    for (const [one, other] of [[0, 1], [1, 2], [3, 4]] as const) {
      assert.ok(distance(seen[one]!.on, seen[other]!.on) < 1, `the hand slides on the flank: ${JSON.stringify(seen[one])} vs ${JSON.stringify(seen[other])}`);
    }
    assert.ok(Math.abs(seen[0]!.lift - seen[1]!.lift) > 5, `the giggle shows (${JSON.stringify(seen)})`);
  });
}
