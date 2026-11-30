import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { BodyOffset } from '../../../src/domain/character/Body.ts';
import { CharacterState } from '../../../src/domain/character/CharacterState.ts';
import type { Pose } from '../../../src/domain/cast/PoseAndExpression.ts';
import { Placement } from '../../../src/domain/scenario/Placement.ts';
import type { StageView } from '../../../src/domain/stage/StageView.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';
import { gizzyDefinition } from '../../../src/presentation/rigs/gizzy/parameters.ts';
import { liaStyleDefinition } from '../../../src/presentation/rigs/lia-style/parameters.ts';
import { bodiesFor } from '../../../src/presentation/scenes/scenario/stage/stageBodies.ts';
import { drawnFigures } from '../../../src/presentation/scenes/scenario/stage/stageFigures.ts';
import { drawnAnchor, drawnHand } from '../../support/drawnReach.ts';

// Review focus 1 (Task 5): the reaching hand lands on the target as both are drawn, whatever their bodies do (breathing,
// a float, a lean): the drawing adds the target's motion to the aim and takes the actor's own off.
const WIDE = AspectRatio.of('16:9');
const spotsAt = (x: number) => Placement.for([{ character: 'nina', position: { x, y: 0.76 } }, { character: 'teo', position: { x: 0.56, y: 0.76 } }], WIDE);
const stateOf = (pose: Pose, body: BodyOffset, seconds = 0) =>
  CharacterState.of({ pose, expression: 'neutral', look: 'other', speaking: false, viseme: 'X', opening: 0, blink: 0, body, seconds });
const VIEW: Omit<StageView, 'reaches'> = { fronts: [], front: [], responses: [], pops: [], props: [], extras: [], shifts: [], pointing: [], wind: { strength: 0, side: 1 } as unknown as StageView['wind'], blowing: { strength: 0, seconds: 0 }, darkness: 0 };

const CASES = [
  {
    label: 'a Gizzy reaching a floating ghost that breathes and sways', x: 0.49, anchor: 'nose',
    cast: [{ id: 'nina', rig: 'gizzy', parameters: {} }, { id: 'teo', rig: 'gizzy', parameters: { species: 'ghost' } }],
    states: { nina: stateOf('neutral', { y: -5, rotation: 1.4, scale: 1.02 }, 0.7), teo: stateOf('neutral', { y: -7, rotation: -1.6, scale: 0.98 }, 0.7) },
  },
  {
    // A lia-style arm is short: a same-size Gizzy's nose is out of its reach, its shoulder is not.
    label: 'a leaning lia-style reaching a Gizzy', x: 0.45, anchor: 'shoulder-right',
    cast: [{ id: 'nina', rig: 'lia-style', parameters: {} }, { id: 'teo', rig: 'gizzy', parameters: {} }],
    states: { nina: stateOf('point', { y: -4, rotation: -1.2, scale: 1.01 }), teo: stateOf('neutral', { y: -6, rotation: 1.5, scale: 0.99 }) },
  },
] as const;

for (const { label, cast, states, x, anchor } of CASES) {
  test(`${label}: the hand lands on the drawn ${anchor}`, () => {
    const SPOTS = spotsAt(x);
    const body = bodiesFor(SPOTS, cast)('teo', { pose: 'neutral' })!;
    const nose = body.anchor(anchor)!;
    const feet = SPOTS[0]!;
    const reach = { character: 'nina', side: 1 as const, arms: [{ arm: 'right' as const, blend: 1, hand: 'open' as const, follow: 'teo', toward: { x: nose.x - feet.x, y: nose.y - feet.y } }] };
    const figures = drawnFigures(SPOTS, { ...VIEW, reaches: [reach], fronts: [{ character: 'nina', arm: 'right', target: 'teo', hand: [] }] }, { stateOf: (id) => states[id as 'nina' | 'teo'], cast });
    const [nina, teo] = figures;
    assert.deepEqual(figures.map(({ spot, overArm }) => [spot.character, overArm]), [['nina', 'right'], ['teo', undefined]], 'the one touching stands behind, its arm over');
    assert.deepEqual(nina!.touches, { target: 'teo', hand: [] }, 'drawn right behind Teo, its arm right over him');
    const target = drawnAnchor(teo!, anchor);
    const hand = drawnHand(nina!);
    assert.ok(Math.hypot(hand.x - target.x, hand.y - target.y) < 1, `hand ${JSON.stringify(hand)} vs nose ${JSON.stringify(target)}`);
    const unfollowed = { x: feet.x + reach.arms[0].toward.x, y: feet.y + reach.arms[0].toward.y };
    assert.ok(Math.hypot(unfollowed.x - target.x, unfollowed.y - target.y) > 3, 'the bodies do move the nose');
  });
}

test('without reaches the drawn figures are the same as before', () => {
  const cast = CASES[0].cast;
  const figures = drawnFigures(spotsAt(0.44), { ...VIEW, reaches: [] }, { stateOf: (id) => CASES[0].states[id as 'nina' | 'teo'], cast });
  assert.deepEqual(figures.map(({ spot }) => spot.character), ['nina', 'teo']);
  assert.equal(figures[0]!.state, CASES[0].states.nina);
  assert.ok(liaStyleDefinition.bodyMotion !== undefined && gizzyDefinition.bodyMotion !== undefined);
});
