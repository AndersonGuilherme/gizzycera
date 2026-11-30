import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ArmGeometry } from '../../../src/domain/character/ArmGeometry.ts';
import { overriddenAngles } from '../../../src/domain/character/ArmOverride.ts';
import type { BodyOffset } from '../../../src/domain/character/Body.ts';
import { CharacterState } from '../../../src/domain/character/CharacterState.ts';
import { HandReach } from '../../../src/domain/character/HandReach.ts';
import { LiaStyleGeometry } from '../../../src/domain/character/LiaStyleGeometry.ts';
import { Species } from '../../../src/domain/character/species/Species.ts';
import type { Pose } from '../../../src/domain/cast/PoseAndExpression.ts';
import { Placement } from '../../../src/domain/scenario/Placement.ts';
import { Stance } from '../../../src/domain/scenario/Stance.ts';
import type { Point } from '../../../src/domain/script/SceneElements.ts';
import type { StageView } from '../../../src/domain/stage/StageView.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';
import { GIZZY_ARMS } from '../../../src/presentation/rigs/gizzy/body.ts';
import { gizzyDefinition } from '../../../src/presentation/rigs/gizzy/parameters.ts';
import { LIA_ARMS } from '../../../src/presentation/rigs/lia-style/body.ts';
import { FEET as LIA_FEET, SHOULDERS } from '../../../src/presentation/rigs/lia-style/measures.ts';
import { liaStyleDefinition } from '../../../src/presentation/rigs/lia-style/parameters.ts';
import { bodiesFor } from '../../../src/presentation/scenes/scenario/stage/stageBodies.ts';
import { drawnFigures, type DrawnFigure } from '../../../src/presentation/scenes/scenario/stage/stageFigures.ts';

// Review focus 1 (Task 5): the reaching hand lands on the target as both are drawn, whatever their bodies do (breathing,
// a float, a lean): the drawing adds the target's motion to the aim and takes the actor's own off.
const WIDE = AspectRatio.of('16:9');
const spotsAt = (x: number) => Placement.for([{ character: 'nina', position: { x, y: 0.76 } }, { character: 'teo', position: { x: 0.56, y: 0.76 } }], WIDE);
const RADIANS = Math.PI / 180;
const stateOf = (pose: Pose, body: BodyOffset, seconds = 0) =>
  CharacterState.of({ pose, expression: 'neutral', look: 'other', speaking: false, viseme: 'X', opening: 0, blink: 0, body, seconds });
const VIEW: Omit<StageView, 'reaches'> = { props: [], extras: [], shifts: [], pointing: [], wind: { strength: 0, side: 1 } as unknown as StageView['wind'], blowing: { strength: 0, seconds: 0 }, darkness: 0 };

/** A rig point as the SVG draws it: the body's transform (in rig units, around `pivot`), then the spot (mirrored when facing left). */
function drawn(figure: DrawnFigure, point: Point, motion: Readonly<{ pivot: Point; y: number; degrees: number; scale: number }>): Point {
  const stance = Stance.of(figure.rig!.stanceFor?.(figure.member!.parameters) ?? figure.rig!.stance);
  const [dx, dy] = [(point.x - motion.pivot.x) * motion.scale, (point.y - motion.pivot.y) * motion.scale];
  const [cos, sin] = [Math.cos(motion.degrees * RADIANS), Math.sin(motion.degrees * RADIANS)];
  const body = { x: motion.pivot.x + dx * cos - dy * sin, y: motion.pivot.y + dx * sin + dy * cos + motion.y };
  return stance.pointFor(figure.spot, body);
}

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

function motionOf(figure: DrawnFigure): Readonly<{ pivot: Point; y: number; degrees: number; scale: number }> {
  const { y, rotation, scale } = figure.state.bodyOffset();
  if (figure.rig!.id === 'lia-style') return { pivot: LIA_FEET, y, degrees: rotation + LiaStyleGeometry.pose(figure.state.pose()).lean, scale };
  const lift = Species.lift((figure.member!.parameters as { species?: 'ghost' }).species ?? 'human', figure.state.videoSeconds()).y;
  return { pivot: { x: 200, y: 590 }, y: y + lift, degrees: rotation, scale };
}

/** Where the actor's right hand is drawn: the overridden angles' hand in rig units, through its body's transform. */
function drawnHand(figure: DrawnFigure): Point {
  const override = figure.state.armOverrides()[0]!;
  const stance = Stance.of(figure.rig!.stance);
  const frame = stance.frameFor(figure.spot);
  const lia = figure.rig!.id === 'lia-style';
  const pose = lia ? LiaStyleGeometry.pose(figure.state.pose()).right : ArmGeometry.for(figure.state.pose()).right;
  const base = lia ? { shoulder: pose.shoulder + SHOULDERS.right.rest, elbow: pose.elbow } : pose;
  const chain = lia ? LIA_ARMS.right : GIZZY_ARMS.right;
  return drawn(figure, HandReach.of(overriddenAngles(base, override, { chain, frame }), chain), motionOf(figure));
}

for (const { label, cast, states, x, anchor } of CASES) {
  test(`${label}: the hand lands on the drawn ${anchor}`, () => {
    const SPOTS = spotsAt(x);
    const body = bodiesFor(SPOTS, cast)('teo', { pose: 'neutral' })!;
    const nose = body.anchor(anchor)!;
    const feet = SPOTS[0]!;
    const reach = { character: 'nina', side: 1 as const, arms: [{ arm: 'right' as const, blend: 1, hand: 'open' as const, follow: 'teo', toward: { x: nose.x - feet.x, y: nose.y - feet.y } }] };
    const figures = drawnFigures(SPOTS, { ...VIEW, reaches: [reach] }, { stateOf: (id) => states[id as 'nina' | 'teo'], cast });
    const [teo, nina] = figures;
    assert.deepEqual(figures.map(({ spot }) => spot.character), ['teo', 'nina'], 'the reaching one is drawn over the other');
    const teoBody = gizzyDefinition.bodyFor!({}).anchors('neutral')[anchor]!;
    const target = drawn(teo!, teoBody, motionOf(teo!));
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
