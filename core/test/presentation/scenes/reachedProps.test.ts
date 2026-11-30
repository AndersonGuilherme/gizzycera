import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Placement } from '../../../src/domain/scenario/Placement.ts';
import type { Point } from '../../../src/domain/script/SceneElements.ts';
import type { ScenarioScene } from '../../../src/domain/script/Scene.ts';
import { PropFrame } from '../../../src/domain/stage/PropFrame.ts';
import { StageFrames } from '../../../src/domain/stage/StageFrames.ts';
import type { PlacedProp } from '../../../src/domain/stage/StageView.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';
import { Frame } from '../../../src/domain/values/Time.ts';
import { SCENE_LIBRARY } from '../../../src/presentation/props/SceneLibraryFromCatalog.ts';
import { propAsset } from '../../../src/presentation/props/propLibrary.ts';
import { previewState } from '../../../src/presentation/remotion/previewState.ts';
import { reachedProps } from '../../../src/presentation/scenes/scenario/stage/reachedProps.ts';
import { anchorsFor } from '../../../src/presentation/scenes/scenario/stage/stageAnchors.ts';
import { animalBodyOf, bodiesFor } from '../../../src/presentation/scenes/scenario/stage/stageBodies.ts';
import { drawnFigures, type DrawnFigure } from '../../../src/presentation/scenes/scenario/stage/stageFigures.ts';
import { drawnHand } from '../../support/drawnReach.ts';

// Task 7 on the real rigs: the flower in a reaching hand goes with that hand as it is drawn, aimed at the target's
// giggling body, instead of staying where the stage put it (inside its holder's own body motion only).
const WIDE = AspectRatio.of('16:9');
const FLOWER = propAsset('flower')!;
const CASTS = [
  ['a Gizzy', [{ id: 'nina', rig: 'gizzy', parameters: {} }, { id: 'teo', rig: 'gizzy', parameters: {} }]],
  ['a lia-style', [{ id: 'nina', rig: 'lia-style', parameters: {} }, { id: 'teo', rig: 'gizzy', parameters: {} }]],
] as const;
const RADIANS = Math.PI / 180;

/** A point through the holder's body follow (the CSS transform the held props are drawn in). */
function followed(figure: DrawnFigure, point: Point): Point {
  const { y, rotation, scale } = figure.state.bodyOffset();
  const unit = figure.spot.height / figure.rig!.stance.viewBox.height;
  const [cos, sin] = [Math.cos(rotation * figure.spot.side * RADIANS), Math.sin(rotation * figure.spot.side * RADIANS)];
  const [dx, dy] = [(point.x - figure.spot.x) * scale, (point.y - figure.spot.y) * scale];
  return { x: figure.spot.x + dx * cos - dy * sin, y: figure.spot.y + y * unit + dx * sin + dy * cos };
}
const gripOf = (prop: PlacedProp) => PropFrame.of(FLOWER).pointFor(prop.ground, prop.height, FLOWER.anchors.grip!);

for (const [label, cast] of CASTS) {
  test(`${label} actor's flower stays in its drawn hand while the tickled one giggles`, () => {
    const base: ScenarioScene = {
      type: 'scenario', background: { vector: 'field' }, characters: [{ character: 'nina', position: 'left' }, { character: 'teo', position: 'right' }],
      props: [{ prop: 'flower', id: 'rose', at: { of: 'nina' } }],
    };
    const spots = Placement.for(base.characters, WIDE);
    const context = { aspect: WIDE, motion: 'standard' as const, facts: SCENE_LIBRARY, anchorOf: anchorsFor(spots, cast), bodyOf: bodiesFor(spots, cast), animalBodyOf };
    const touch = { by: 'nina', target: 'teo', kind: 'touch' as const, at: 'nose' as const, with: 'rose' };
    const frames = StageFrames.of({ base, events: [{ frame: 0, changes: { touch } }], ends: [150, 300] }, context);
    const { reached } = frames.contacts()[0]!;
    let unfollowed = 0;
    for (const frame of [reached + 4, reached + 12, reached + 20, reached + 30]) {
      const view = frames.at(frame);
      const figures = drawnFigures(spots, view, { stateOf: (id) => previewState(id, {}, Frame.of(frame)), cast });
      const nina = figures.find(({ spot }) => spot.character === 'nina')!;
      const [before, after] = [view, reachedProps(view, figures)].map((shown) => followed(nina, gripOf(shown.props.find(({ id }) => id === 'rose')!)));
      const hand = drawnHand(nina);
      assert.ok(Math.hypot(after!.x - hand.x, after!.y - hand.y) < 2, `frame ${frame}: grip ${JSON.stringify(after)}, hand ${JSON.stringify(hand)}`);
      unfollowed = Math.max(unfollowed, Math.hypot(before!.x - hand.x, before!.y - hand.y));
    }
    assert.ok(unfollowed > 2, `without following, the flower would leave the hand (${unfollowed} px)`);
  });
}

test('without reaches the view is returned as it is', () => {
  const base: ScenarioScene = { type: 'scenario', background: { vector: 'field' }, characters: [{ character: 'nina', position: 'left' }] };
  const view = StageFrames.of({ base, events: [] }, { aspect: WIDE, motion: 'standard', facts: SCENE_LIBRARY, anchorOf: () => undefined }).at(0);
  assert.equal(reachedProps(view, []), view);
});
