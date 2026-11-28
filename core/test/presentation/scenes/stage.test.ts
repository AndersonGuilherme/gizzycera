import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CharacterState } from '../../../src/domain/character/CharacterState.ts';
import type { Pose } from '../../../src/domain/cast/PoseAndExpression.ts';
import { Placement } from '../../../src/domain/scenario/Placement.ts';
import { Stance } from '../../../src/domain/scenario/Stance.ts';
import type { ScenarioScene } from '../../../src/domain/script/Scene.ts';
import type { StageView } from '../../../src/domain/stage/StageView.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';
import { gizzyDefinition } from '../../../src/presentation/rigs/gizzy/parameters.ts';
import { propMoment, scenerySway } from '../../../src/presentation/scenes/scenario/stage/propMoment.ts';
import { anchorsFor } from '../../../src/presentation/scenes/scenario/stage/stageAnchors.ts';
import { bodyFollow, drawnFigures } from '../../../src/presentation/scenes/scenario/stage/stageFigures.ts';
import { StagePlans } from '../../../src/presentation/scenes/scenario/stage/StagePlans.ts';
import { FakeSceneLibrary } from '../../doubles/FakeSceneLibrary.ts';

const WIDE = AspectRatio.of('16:9');
const BASE: ScenarioScene = {
  type: 'scenario', background: { vector: 'field' }, characters: [{ character: 'nina', position: 'left' }, { character: 'pino', position: 'right' }],
  props: [{ prop: 'ball', id: 'held', at: { of: 'nina' } }, { prop: 'ball', position: 'center' }],
};
const SPOTS = Placement.for(BASE.characters, WIDE);
const CAST = [{ id: 'nina', rig: 'gizzy', parameters: {} }, { id: 'pino', rig: 'giz', parameters: {} }, { id: 'ghost', parameters: {} }];
const stateIn = (pose: Pose, body = { y: 0, rotation: 0, scale: 1 }) =>
  CharacterState.of({ pose, expression: 'neutral', look: 'other', speaking: false, viseme: 'X', opening: 0, blink: 0, body });
const standing = () => stateIn('neutral');
const handOf = (character: string, pose: Pose) => {
  const spot = SPOTS.find((item) => item.character === character)!;
  return Stance.of(gizzyDefinition.stance).pointFor(spot, gizzyDefinition.hand!(pose));
};
const plans = (events = [] as { frame: number; changes: object }[]) =>
  StagePlans.of({ track: { base: BASE, events }, aspect: WIDE, motion: 'standard', facts: new FakeSceneLibrary(), cast: CAST });
const near = (actual: { x: number; y: number }, expected: { x: number; y: number }) =>
  assert.ok(Math.hypot(actual.x - expected.x, actual.y - expected.y) < 1e-6, `${JSON.stringify(actual)} ≠ ${JSON.stringify(expected)}`);

test('anchors: the facing palm in the pose (mirrored for a character facing left), the head top, the feet', () => {
  const anchors = anchorsFor(SPOTS, CAST, standing);
  near(anchors('nina', 'hand')!, handOf('nina', 'neutral'));
  const pino = SPOTS.find((spot) => spot.character === 'pino')!;
  assert.equal(pino.side, -1);
  assert.ok(anchors('pino', 'hand')!.x < pino.x, 'a character facing left holds on its left');
  assert.deepEqual(anchors('nina', 'feet'), { x: SPOTS[0]!.x, y: SPOTS[0]!.y });
  assert.ok(anchors('nina', 'head')!.y < handOf('nina', 'neutral').y);
  assert.equal(anchors('ghost', 'hand'), undefined);
  assert.equal(anchors('nobody', 'hand'), undefined);
});

test('a held prop sits in the hand of the pose its holder has in this frame, and in the pointing hand while it points', () => {
  const stage = plans([{ frame: 30, changes: { point: { character: 'nina', at: 'pino' } } }]);
  const heldGrip = (view: StageView) => {
    const held = view.props.find(({ id }) => id === 'held')!;
    return { x: held.ground.x, y: held.ground.y - held.height / 2 };
  };
  near(heldGrip(stage.viewAt(0, { spots: SPOTS, stateOf: standing })), handOf('nina', 'neutral'));
  near(heldGrip(stage.viewAt(0, { spots: SPOTS, stateOf: () => stateIn('explain') })), handOf('nina', 'explain'));
  near(heldGrip(stage.viewAt(40, { spots: SPOTS, stateOf: standing })), handOf('nina', 'point'));
  // the same frame gives the same view whichever frame was drawn first
  const fresh = plans([{ frame: 30, changes: { point: { character: 'nina', at: 'pino' } } }]);
  assert.deepEqual(fresh.viewAt(40, { spots: SPOTS, stateOf: standing }), stage.viewAt(40, { spots: SPOTS, stateOf: standing }));
});

test('the drawn characters take the stage shifts (feet) and pointing (pose and side)', () => {
  const view = plans([{ frame: 0, changes: { point: { character: 'pino', at: 'far-right' } } }]).viewAt(5, { spots: SPOTS, stateOf: standing });
  const [nina, pino] = drawnFigures(SPOTS, { ...view, shifts: [{ character: 'nina', feet: { x: 100, y: 800 }, moving: true }] }, standing);
  assert.deepEqual([nina!.spot.x, nina!.spot.y, nina!.moving, nina!.state.pose()], [100, 800, true, 'neutral']);
  assert.deepEqual([pino!.spot.side, pino!.state.pose(), pino!.moving], [1, 'point', false]);
});

test('a held prop moves with its holder\'s body: the rig\'s lift and lean around the feet, mirrored when it faces left', () => {
  const figure = { spot: SPOTS[1]!, state: stateIn('think', { y: -2, rotation: 3, scale: 1.01 }), moving: false };
  const unit = SPOTS[1]!.height / 630;
  assert.deepEqual(bodyFollow(figure, CAST[1]), { transform: `translate(0px, ${-2 * unit}px) rotate(-3deg) scale(1.01)`, transformOrigin: `${SPOTS[1]!.x}px ${SPOTS[1]!.y}px` });
  assert.equal(bodyFollow(figure, CAST[2]), undefined);
});

test('a prop\'s moment carries the wind\'s strength, its blown seconds and the move\'s seconds (Task 7 carry)', () => {
  const view = plans([{ frame: 0, changes: { wind: { strength: 1, from: 'right' }, moves: [{ who: 'ball', path: 'arc', to: 'far-right' }] } }])
    .viewAt(15, { spots: SPOTS, stateOf: standing });
  const ball = view.props.find(({ id }) => id === 'ball')!;
  const moment = propMoment(view, ball, { frame: 15, mode: 'gentle' });
  assert.equal(moment.windStrength, view.blowing.strength);
  assert.equal(moment.windSeconds, view.blowing.seconds);
  assert.ok(moment.windStrength > 0 && moment.windStrength < 1, 'still ramping in');
  assert.equal(moment.travelSeconds, 0.5);
  assert.deepEqual([moment.seconds, moment.moving, moment.mode], [0.5, true, 'gentle']);
  assert.ok(moment.windAngle < 0, 'a wind from the right leans to the left');
  assert.ok(scenerySway(view, { frame: 15, mode: 'standard' }) < 0);
  assert.equal(scenerySway(plans().viewAt(15, { spots: SPOTS, stateOf: standing }), { frame: 15, mode: 'standard' }), 0);
});
