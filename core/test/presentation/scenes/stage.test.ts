import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CharacterState } from '../../../src/domain/character/CharacterState.ts';
import type { Pose } from '../../../src/domain/cast/PoseAndExpression.ts';
import { Placement } from '../../../src/domain/scenario/Placement.ts';
import { Stance } from '../../../src/domain/scenario/Stance.ts';
import type { ScenarioScene } from '../../../src/domain/script/Scene.ts';
import type { PoseChange } from '../../../src/domain/stage/Postures.ts';
import { PropFrame } from '../../../src/domain/stage/PropFrame.ts';
import { StageFrames } from '../../../src/domain/stage/StageFrames.ts';
import type { StageEventJson } from '../../../src/domain/stage/StageEvents.ts';
import type { PlacedProp, StageView } from '../../../src/domain/stage/StageView.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';
import { gizzyDefinition } from '../../../src/presentation/rigs/gizzy/parameters.ts';
import { propMoment, scenerySway } from '../../../src/presentation/scenes/scenario/stage/propMoment.ts';
import { propPlacing } from '../../../src/presentation/scenes/scenario/stage/propPlacing.ts';
import { anchorsFor } from '../../../src/presentation/scenes/scenario/stage/stageAnchors.ts';
import { bodyFollow, drawnFigures, holdersOf } from '../../../src/presentation/scenes/scenario/stage/stageFigures.ts';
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
const handOf = (character: string, pose: Pose, side?: -1 | 1) => {
  const spot = SPOTS.find((item) => item.character === character)!;
  return Stance.of(gizzyDefinition.stance).pointFor({ ...spot, side: side ?? spot.side }, gizzyDefinition.hand!(pose));
};
const LIBRARY = new FakeSceneLibrary();
const stageOf = (events: StageEventJson[] = [], poses: PoseChange[] = []) =>
  StageFrames.of({ base: BASE, events, poses }, { aspect: WIDE, motion: 'standard', facts: LIBRARY, anchorOf: anchorsFor(SPOTS, CAST) });
const near = (actual: { x: number; y: number }, expected: { x: number; y: number }) =>
  assert.ok(Math.hypot(actual.x - expected.x, actual.y - expected.y) < 1e-6, `${JSON.stringify(actual)} ≠ ${JSON.stringify(expected)}`);
const gripOf = (view: StageView, id: string) => {
  const held = view.props.find((prop) => prop.id === id)!;
  return { x: held.ground.x, y: held.ground.y - held.height / 2 };
};

test('anchors: the facing palm in the posture asked (mirrored for a side to the left), the head top, the feet', () => {
  const anchors = anchorsFor(SPOTS, CAST);
  near(anchors('nina', 'hand', { pose: 'neutral' })!, handOf('nina', 'neutral'));
  near(anchors('nina', 'hand', { pose: 'point', side: -1 })!, handOf('nina', 'point', -1));
  const pino = SPOTS.find((spot) => spot.character === 'pino')!;
  assert.equal(pino.side, -1);
  assert.ok(anchors('pino', 'hand', { pose: 'neutral' })!.x < pino.x, 'a character facing left holds on its left');
  assert.deepEqual(anchors('nina', 'feet', { pose: 'neutral' }), { x: SPOTS[0]!.x, y: SPOTS[0]!.y });
  assert.ok(anchors('nina', 'head', { pose: 'neutral' })!.y < handOf('nina', 'neutral').y);
  assert.equal(anchors('ghost', 'hand', { pose: 'neutral' }), undefined);
  assert.equal(anchors('nobody', 'hand', { pose: 'neutral' }), undefined);
});

test('a reaching arm moves the hand anchor onto its target, and the body anchors are the rig body\'s in px', () => {
  const anchors = anchorsFor(SPOTS, CAST);
  const nina = SPOTS.find((spot) => spot.character === 'nina')!;
  const toward = { x: 0.25 * nina.height * nina.side, y: -0.45 * nina.height };
  const posture = { pose: 'neutral' as const, arms: [{ arm: 'right' as const, blend: 1, hand: 'open' as const, toward }] };
  const hand = anchors('nina', 'hand', posture)!;
  assert.ok(Math.hypot(hand.x - (nina.x + toward.x), hand.y - (nina.y + toward.y)) < 1, JSON.stringify(hand));
  const nose = anchors('nina', 'nose', posture)!;
  const head = Stance.of(gizzyDefinition.stance).headBoxFor(nina);
  const within = nose.x >= head.x && nose.x <= head.x + head.width && nose.y >= head.y && nose.y <= head.y + head.height;
  assert.ok(within, `${JSON.stringify(nose)} outside the head`);
  assert.equal(anchors('ghost', 'nose', posture), undefined);
});

test('a held prop sits in the hand of its holder\'s pose at each frame, and in the pointing hand while it points', () => {
  const stage = stageOf([{ frame: 30, changes: { point: { character: 'nina', at: 'pino' } } }], [{ frame: 0, character: 'nina', pose: 'neutral' }, { frame: 10, character: 'nina', pose: 'explain' }]);
  near(gripOf(stage.at(5), 'held'), handOf('nina', 'neutral'));
  near(gripOf(stage.at(20), 'held'), handOf('nina', 'explain'));
  near(gripOf(stage.at(40), 'held'), handOf('nina', 'point', 1));
  near(gripOf(stage.at(95), 'held'), handOf('nina', 'explain'));
});

// The reviewer's probe: replanning the run whenever a pose changed made a throw jump 192–380 px in a frame.
test('a throw from the real rig\'s hand never jumps when the thrower changes pose or points mid-flight', () => {
  const cap = (1.0 * 1920) / 30 + 1e-6;
  for (const pose of ['explain', 'celebrate', 'raise', 'think', 'wave', 'shrug', 'hand-on-head'] as const) {
    const throwing = [{ frame: 0, changes: { throw: { character: 'nina', prop: 'held', to: 'far-right' } } }];
    const stages = [stageOf(throwing, [{ frame: 0, character: 'nina', pose: 'neutral' }, { frame: 10, character: 'nina', pose }]), stageOf([...throwing, { frame: 8, changes: { point: { character: 'nina', at: 'far-left' } } }])];
    stages.forEach((stage) => {
      const grounds = Array.from({ length: 60 }, (_empty, frame) => stage.at(frame).props.find(({ id }) => id === 'held')!.ground);
      const longest = Math.max(...grounds.slice(1).map((now, index) => Math.hypot(now.x - grounds[index]!.x, now.y - grounds[index]!.y)));
      assert.ok(longest <= cap, `${pose}: ${longest}`);
    });
  }
});

test('the drawn characters take the stage shifts (feet) and pointing (pose and side), with their cast member and rig', () => {
  const view = stageOf([{ frame: 0, changes: { point: { character: 'pino', at: 'far-right' } } }]).at(5);
  const [nina, pino] = drawnFigures(SPOTS, { ...view, shifts: [{ character: 'nina', feet: { x: 100, y: 800 }, moving: true }] }, { stateOf: standing, cast: CAST });
  assert.deepEqual([nina!.spot.x, nina!.spot.y, nina!.moving, nina!.state.pose(), nina!.member?.id, nina!.rig?.id], [100, 800, true, 'neutral', 'nina', 'gizzy']);
  assert.deepEqual([pino!.spot.side, pino!.state.pose(), pino!.moving, pino!.rig?.id], [1, 'point', false, 'gizzy']);
});

test('a held prop moves with its holder\'s body: the rig\'s lift and lean around the feet, mirrored when it faces left', () => {
  const [, pino] = drawnFigures(SPOTS, stageOf().at(0), { stateOf: () => stateIn('think', { y: -2, rotation: 3, scale: 1.01 }), cast: CAST });
  const unit = SPOTS[1]!.height / 630;
  assert.deepEqual(bodyFollow(pino!), { transform: `translate(0px, ${-2 * unit}px) rotate(-3deg) scale(1.01)`, transformOrigin: `${SPOTS[1]!.x}px ${SPOTS[1]!.y}px` });
  assert.equal(bodyFollow({ ...pino!, rig: undefined }), undefined);
});

test('a held prop faces the way its holder faces, its grip still in the hand, and takes its holder\'s chalk', () => {
  const view = stageOf().at(0);
  const holders = holdersOf(drawnFigures(SPOTS, view, { stateOf: standing, cast: CAST }), view);
  assert.deepEqual([holders.get('nina')?.side, holders.get('pino')?.side, holders.get('pino')?.height], [1, -1, SPOTS[1]!.height]);
  const KITE = LIBRARY.prop('kite')!;
  const prop: PlacedProp = { id: 'k', prop: 'kite', ground: { x: 500, y: 700 }, height: 200, layer: 'front', heldBy: 'pino', colors: {}, open: 0, lit: 1, moving: false, travelSeconds: 0 };
  const grip = PropFrame.of(KITE).pointFor(prop.ground, prop.height, KITE.anchors.grip!);
  const facing = propPlacing(prop, KITE, { holder: { side: -1, height: 640 }, figureHeight: 700 });
  assert.equal(facing.side, -1);
  // mirrored around its view-box ground inside the drawing: the grip lands on the same point
  const scale = prop.height / KITE.viewBox.height;
  assert.ok(Math.abs(facing.corner.x + (2 * KITE.ground.x - KITE.anchors.grip!.x - KITE.viewBox.x) * scale - grip.x) < 1e-6);
  assert.equal(facing.chalk, (6 * 640) / 630);
  assert.deepEqual(propPlacing(prop, KITE, { figureHeight: 700 }), { corner: PropFrame.of(KITE).rectangleFor(prop.ground, prop.height), side: 1, chalk: (6 * 700) / 630 });
});

test('a prop\'s moment carries the wind\'s strength, its blown seconds and the move\'s seconds (Task 7 carry)', () => {
  const view = stageOf([{ frame: 0, changes: { wind: { strength: 1, from: 'right' }, moves: [{ who: 'ball', path: 'arc', to: 'far-right' }] } }]).at(15);
  const ball = view.props.find(({ id }) => id === 'ball')!;
  const moment = propMoment(view, ball, { frame: 15, mode: 'gentle' });
  assert.equal(moment.windStrength, view.blowing.strength);
  assert.equal(moment.windSeconds, view.blowing.seconds);
  assert.ok(moment.windStrength > 0 && moment.windStrength < 1, 'still ramping in');
  assert.equal(moment.travelSeconds, 0.5);
  assert.deepEqual([moment.seconds, moment.moving, moment.mode], [0.5, true, 'gentle']);
  assert.ok(moment.windAngle < 0, 'a wind from the right leans to the left');
  assert.ok(scenerySway(view, { frame: 15, mode: 'standard' }) < 0);
  assert.equal(scenerySway(stageOf().at(15), { frame: 15, mode: 'standard' }), 0);
});
