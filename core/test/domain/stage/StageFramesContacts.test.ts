import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { BodyAnchor } from '../../../src/domain/character/BodyAnchors.ts';
import { Placement } from '../../../src/domain/scenario/Placement.ts';
import type { Point } from '../../../src/domain/script/SceneElements.ts';
import type { CharacterInScene, ScenarioScene } from '../../../src/domain/script/Scene.ts';
import type { TouchJson } from '../../../src/domain/script/StageElements.ts';
import type { Posture } from '../../../src/domain/stage/Postures.ts';
import { StageFrames } from '../../../src/domain/stage/StageFrames.ts';
import type { FigureBody } from '../../../src/domain/stage/contactReach.ts';
import { fastSteps } from '../../../src/domain/stage/stageSpeeds.ts';
import type { AnchorResolver, PlacedProp, StageContext } from '../../../src/domain/stage/StageView.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';
import { PropFrame } from '../../../src/domain/stage/PropFrame.ts';
import { PropMotions } from '../../../src/domain/stage/PropMotions.ts';
import { propMoment } from '../../../src/domain/stage/propMoment.ts';
import type { ElementLookup } from '../../../src/domain/stage/ElementFacts.ts';
import { propAsset } from '../../../src/presentation/props/propLibrary.ts';
import { FakeSceneLibrary } from '../../doubles/FakeSceneLibrary.ts';

// Task 5: a touch walks the actor into reach (a normal move, so W5 applies), eases the facing arm onto the target's anchor
// in 0.4 s, holds it there to the line's end and eases it back; the actor stays where it arrived.
const WIDE = AspectRatio.of('16:9');
const at = (character: string, position: CharacterInScene['position']): CharacterInScene => ({ character, position });
const sceneOf = (characters: CharacterInScene[], props: ScenarioScene['props'] = []): ScenarioScene =>
  ({ type: 'scenario', background: { vector: 'field' }, characters, props });
const APART = [at('nina', 'left'), at('fofo', 'right')];

// A same-size fake body, px from the feet when facing right (x mirrors with the side): the arms hang 330 px up, 200 long.
const PARTS: Readonly<Partial<Record<BodyAnchor, Point>>> = {
  'nose': { x: 20, y: -450 }, 'head-top': { x: 0, y: -560 }, 'shoulder-left': { x: -40, y: -330 }, 'shoulder-right': { x: 40, y: -330 }, 'belly': { x: 0, y: -200 },
};
const HAND = { x: 60, y: -260 };
const spotsOf = (scene: ScenarioScene) => Placement.for(scene.characters, WIDE);
// The fake props, and the library's real flower (it touches by its tip).
const FAKE = new FakeSceneLibrary();
const FACTS: ElementLookup = { prop: (id) => (id === 'flower' ? propAsset('flower') : FAKE.prop(id)), animal: (id) => FAKE.animal(id) };

function contextOf(scene: ScenarioScene): StageContext {
  const spots = spotsOf(scene);
  const placed = (character: string, posture: Posture, point: Point) => {
    const spot = spots.find((item) => item.character === character)!;
    const side = posture.side ?? spot.side;
    return { x: spot.x + point.x * side, y: spot.y + point.y };
  };
  const bodyOf = (character: string, posture: Posture): FigureBody | undefined => {
    if (!spots.some((spot) => spot.character === character)) return undefined;
    const shoulder = (name: 'left' | 'right') => ({ shoulder: placed(character, posture, PARTS[`shoulder-${name}`]!), length: 200 });
    const anchor = (name: BodyAnchor) => (PARTS[name] === undefined ? undefined : placed(character, posture, PARTS[name]!));
    const box = ({ x: left, y: top, width, height }: { x: number; y: number; width: number; height: number }) => {
      const [one, other] = [placed(character, posture, { x: left, y: top }), placed(character, posture, { x: left + width, y: top })];
      return { x: Math.min(one.x, other.x), y: one.y, width, height };
    };
    const arms = { left: shoulder('left'), right: shoulder('right') };
    return { rig: 'fake', anchor, arms, width: 160, height: 600, head: 200, headBox: box({ x: -100, y: -600, width: 200, height: 200 }), skull: box({ x: -100, y: -600, width: 200, height: 200 }), fullHead: box({ x: -100, y: -600, width: 200, height: 200 }), face: box({ x: -30, y: -500, width: 100, height: 120 }) };
  };
  const anchorOf: AnchorResolver = (character, _anchor, posture) => {
    const spot = spots.find((item) => item.character === character);
    if (spot === undefined) return undefined;
    const hand = placed(character, posture, HAND);
    const reach = (posture.arms ?? []).filter((arm) => arm.arm === 'right' && 'toward' in arm).at(-1);
    if (reach === undefined || !('toward' in reach)) return hand;
    const target = { x: spot.x + reach.toward.x, y: spot.y + reach.toward.y };
    return { x: hand.x + (target.x - hand.x) * reach.blend, y: hand.y + (target.y - hand.y) * reach.blend };
  };
  return { aspect: WIDE, motion: 'standard', facts: FACTS, anchorOf, bodyOf };
}

const touchOf = (touch: Partial<TouchJson> = {}): TouchJson => ({ by: 'nina', target: 'fofo', kind: 'tickle', ...touch });
function framesOf(touch: TouchJson, options: { scene?: ScenarioScene; ends?: number[] } = {}) {
  const scene = options.scene ?? sceneOf(APART);
  return { scene, frames: StageFrames.of({ base: scene, events: [{ frame: 0, changes: { touch } }], ends: options.ends ?? [150, 300] }, contextOf(scene)) };
}
const near = (actual: Point, expected: Point, label: string) => nearWithin(actual, expected, { label, within: 1 });
const nearWithin = (actual: Point, expected: Point, { label, within }: { label: string; within: number }) =>
  assert.ok(Math.hypot(actual.x - expected.x, actual.y - expected.y) <= within, `${label}: ${JSON.stringify(actual)} ≠ ${JSON.stringify(expected)}`);
const fofoAnchor = (scene: ScenarioScene, anchor: BodyAnchor) => contextOf(scene).bodyOf!('fofo', { pose: 'neutral' })!.anchor(anchor)!;

test('a tickle from across the stage walks Nina into reach, within the speed caps', () => {
  const { frames } = framesOf(touchOf());
  assert.deepEqual(frames.moves().map(({ who }) => who), ['nina']);
  assert.deepEqual(fastSteps(frames, { aspect: WIDE, motion: 'standard', until: 200 }), []);
  const [window] = frames.contacts();
  const move = frames.moves()[0]!;
  assert.deepEqual(window, { kind: 'tickle', actor: 'nina', target: 'fofo', anchor: 'belly', arm: 'right', start: 0, reached: move.start + move.frames + 12, end: 150, side: 1, rise: 12 });
});

test('at the reached frame the facing arm is on Fofo\'s tummy (a bare-hand tickle), open, fully blended', () => {
  const { scene, frames } = framesOf(touchOf());
  const { reached } = frames.contacts()[0]!;
  const reach = frames.at(reached).reaches;
  assert.equal(reach.length, 1);
  const [arm] = reach[0]!.arms;
  assert.equal(reach[0]!.character, 'nina');
  assert.equal(reach[0]!.side, 1);
  assert.ok(arm !== undefined && 'toward' in arm);
  assert.deepEqual([arm.arm, arm.blend, arm.hand, arm.follow], ['right', 1, 'open', 'fofo']);
  const feet = frames.feet(reached).get('nina')!;
  const belly = fofoAnchor(scene, 'belly');
  near({ x: feet.x + arm.toward.x, y: feet.y + arm.toward.y }, { x: belly.x - 0.6 * 80, y: belly.y }, 'hand on the near flank (60 % of the half-width toward Nina)');
});

test('0.4 s after the line ends nothing reaches, and Nina stays where she arrived', () => {
  const { frames } = framesOf(touchOf());
  const move = frames.moves()[0]!;
  const arrived = frames.feet(move.start + move.frames).get('nina')!;
  assert.ok(frames.at(150 + 6).reaches.length === 1);
  assert.deepEqual(frames.at(150 + 12).reaches, []);
  nearWithin(frames.feet(400).get('nina')!, arrived, { label: 'stays', within: 1e-6 });
});

test('an actor already in reach (and clear of the face) plans no walk', () => {
  const { frames } = framesOf(touchOf({ kind: 'touch' }), { scene: sceneOf([at('nina', { x: 0.62, y: 0.76 }), at('fofo', 'right')]) });
  assert.deepEqual(frames.moves(), []);
  assert.equal(frames.contacts()[0]!.reached, 12);
});

test('a target behind the actor turns it around for the touch, the facing arm reaching', () => {
  const scene = sceneOf([at('fofo', { x: 0.3, y: 0.76 }), at('nina', { x: 0.36, y: 0.76 })]);
  assert.equal(spotsOf(scene).find(({ character }) => character === 'nina')!.side, 1);
  const { frames } = framesOf(touchOf({ kind: 'poke' }), { scene });
  const [window] = frames.contacts();
  assert.deepEqual([window!.side, window!.anchor], [-1, 'belly']);
  const reach = frames.at(window!.reached).reaches[0]!;
  assert.deepEqual([reach.side, reach.arms[0]!.arm, reach.arms[0]!.hand], [-1, 'right', 'index']);
});

test('a pat on a same-size character falls back to its shoulder nearer Nina (its head is out of reach)', () => {
  const { scene, frames } = framesOf(touchOf({ kind: 'pat' }));
  const anchor = frames.contacts()[0]!.anchor;
  const nina = spotsOf(scene)[0]!;
  const nearer = (['shoulder-left', 'shoulder-right'] as const).reduce((best, name) =>
    (Math.abs(fofoAnchor(scene, name).x - nina.x) < Math.abs(fofoAnchor(scene, best).x - nina.x) ? name : best));
  assert.equal(anchor, nearer);
});

test('a prop in Nina\'s facing hand goes with the reaching hand', () => {
  const scene = sceneOf(APART, [{ prop: 'ball', id: 'flower', at: { of: 'nina' } }]);
  const { frames } = framesOf(touchOf({ with: 'flower' }), { scene });
  const { reached } = frames.contacts()[0]!;
  const prop = frames.at(reached).props.find(({ id }) => id === 'flower')!;
  near({ x: prop.ground.x, y: prop.ground.y - prop.height / 2 }, fofoAnchor(scene, 'nose'), 'grip on the reaching hand');
  assert.equal(frames.at(reached).reaches[0]!.arms[0]!.hand, 'fist');
  assert.equal(frames.contacts()[0]!.anchor, 'nose', 'a tickle with a prop goes for the nose');
});

test('a touch on the run\'s last line ends early enough for its ease-out', () => {
  const scene = sceneOf([at('nina', { x: 0.66, y: 0.76 }), at('fofo', 'right')]);
  const { frames } = framesOf(touchOf(), { scene, ends: [60] });
  const [window] = frames.contacts();
  assert.equal(window!.end, 48);
  assert.deepEqual(frames.at(60).reaches, []);
});

test('the walk stops before Nina\'s head would cover Fofo\'s face, from far or from too near', () => {
  for (const x of [0.28, 0.66]) {
    const scene = sceneOf([at('nina', { x, y: 0.76 }), at('fofo', 'right')]);
    const { frames } = framesOf(touchOf(), { scene });
    const [move] = frames.moves();
    assert.ok(move !== undefined, `from ${x}`);
    const feet = frames.feet(move.start + move.frames).get('nina')!;
    const head = feet.x + 100;
    const face = contextOf(scene).bodyOf!('fofo', { pose: 'neutral' })!.face!;
    assert.ok(head <= face.x + 1e-6, `from ${x}: head ends at ${head}, the face starts at ${face.x}`);
  }
});

test('a character that touches someone has its reaching arm drawn over its target for the whole run, and nobody else', () => {
  const { frames } = framesOf(touchOf());
  for (const frame of [0, 100, 400]) assert.deepEqual(frames.at(frame).fronts, [{ character: 'nina', arm: 'right', target: 'fofo', hand: [] }]);
  const still = StageFrames.of({ base: sceneOf(APART), events: [] }, contextOf(sceneOf(APART)));
  assert.deepEqual(still.at(0).fronts, []);
});

test('a touch or a pat at the belly stays in the middle; a poke there goes to the near flank too', () => {
  for (const [kind, over] of [['touch', 0], ['pat', 0], ['poke', -48]] as const) {
    const { scene, frames } = framesOf(touchOf({ kind, at: 'belly' }));
    const { reached } = frames.contacts()[0]!;
    const arm = frames.at(reached).reaches[0]!.arms[0]!;
    assert.ok('toward' in arm);
    const [feet, belly] = [frames.feet(reached).get('nina')!, fofoAnchor(scene, 'belly')];
    near({ x: feet.x + arm.toward.x, y: feet.y + arm.toward.y }, { x: belly.x + over, y: belly.y }, kind);
  }
});

test('of what Nina holds, only the prop in her reaching hand goes over Fofo with her arm (a hat stays on her head)', () => {
  const scene = sceneOf(APART, [{ prop: 'ball', id: 'flower', at: { of: 'nina' } }, { prop: 'ball', id: 'hat', at: { of: 'nina', anchor: 'head' } }]);
  const { frames } = framesOf(touchOf({ with: 'flower' }), { scene });
  for (const frame of [0, frames.contacts()[0]!.reached, 200]) {
    assert.deepEqual(frames.at(frame).fronts, [{ character: 'nina', arm: 'right', target: 'fofo', hand: ['flower'] }], `frame ${frame}`);
  }
});

// Task 7: with a held prop that has a tip, the tip is the end effector: the hand goes where the tip lands on the anchor,
// the prop tilted toward it (at most 45°, eased with the reach).
const FLOWER = [{ prop: 'flower', id: 'rose', at: { of: 'nina' } }] as const;
const handAt = (frames: StageFrames, frame: number): Point => {
  const arm = frames.at(frame).reaches[0]!.arms[0]!;
  assert.ok('toward' in arm);
  const feet = frames.feet(frame).get('nina')!;
  return { x: feet.x + arm.toward.x, y: feet.y + arm.toward.y };
};
const turn = (point: Point, pivot: Point, degrees: number): Point => {
  const [cos, sin] = [Math.cos((degrees * Math.PI) / 180), Math.sin((degrees * Math.PI) / 180)];
  return { x: pivot.x + (point.x - pivot.x) * cos - (point.y - pivot.y) * sin, y: pivot.y + (point.x - pivot.x) * sin + (point.y - pivot.y) * cos };
};
const FLOWER_FACTS = propAsset('flower')!;
// The flower's tip as the props layer draws it (facing right): leaned around its pivot, then tilted around its grip (the hand).
function drawnTip(prop: PlacedProp, lean = 0): Point {
  const frame = PropFrame.of(FLOWER_FACTS);
  const at = (local: Point) => frame.pointFor(prop.ground, prop.height, local);
  const leaned = turn(at(FLOWER_FACTS.anchors.tip!), at(frame.pivot()), lean);
  return turn(leaned, at(FLOWER_FACTS.anchors.grip!), prop.tilt ?? 0);
}

test('a tickle with a held flower tilts it 45° toward Fofo and puts its tip on his nose, the hand a tip length away', () => {
  const scene = sceneOf(APART, [...FLOWER]);
  const { frames } = framesOf(touchOf({ with: 'rose' }), { scene });
  const { reached, anchor } = frames.contacts()[0]!;
  assert.equal(anchor, 'nose');
  const prop = frames.at(reached).props.find(({ id }) => id === 'rose')!;
  assert.ok(Math.abs(prop.tilt! - 45) < 1e-9, `tilt ${prop.tilt}`);
  const nose = fofoAnchor(scene, 'nose');
  nearWithin(drawnTip(prop), nose, { label: 'tip on the nose', within: 2 });
  const length = ((FLOWER_FACTS.anchors.grip!.y - FLOWER_FACTS.anchors.tip!.y) * prop.height) / FLOWER_FACTS.viewBox.height;
  const rad = Math.PI / 4;
  nearWithin(handAt(frames, reached), { x: nose.x - length * Math.sin(rad), y: nose.y + length * Math.cos(rad) }, { label: 'hand down-left of the nose', within: 2 });
});

test('the flower tilts from upright with the reach and back after it, its tip never faster than the W5 cap', () => {
  const scene = sceneOf(APART, [...FLOWER]);
  const { frames } = framesOf(touchOf({ kind: 'touch', at: 'nose', with: 'rose' }), { scene });
  const tiltAt = (frame: number) => frames.at(frame).props.find(({ id }) => id === 'rose')!.tilt;
  const { start, reached, end } = frames.contacts()[0]!;
  assert.equal(tiltAt(start), undefined);
  assert.ok(tiltAt(reached - 4)! > 0 && tiltAt(reached - 4)! < 45, `${tiltAt(reached - 4)}`);
  assert.equal(tiltAt(end + 40), undefined);
  const cap = (0.6 * WIDE.width()) / 30;
  for (let frame = start + 1; frame < end + 30; frame += 1) {
    const [before, now] = [frames.at(frame - 1), frames.at(frame)].map((view) => drawnTip(view.props.find(({ id }) => id === 'rose')!));
    assert.ok(Math.hypot(now!.x - before!.x, now!.y - before!.y) <= cap, `frame ${frame}: ${Math.hypot(now!.x - before!.x, now!.y - before!.y)} px`);
  }
});

test('Nina stops farther from Fofo with the flower than with an empty hand on the nose', () => {
  const endOf = (frames: StageFrames) => {
    const move = frames.moves()[0]!;
    return frames.feet(move.start + move.frames).get('nina')!.x;
  };
  const bare = framesOf(touchOf({ at: 'nose' })).frames;
  const held = framesOf(touchOf({ with: 'rose' }), { scene: sceneOf(APART, [...FLOWER]) }).frames;
  assert.ok(endOf(held) < endOf(bare) - 10, `with the flower ${endOf(held)}, bare ${endOf(bare)}`);
});

test('a held prop without a tip (a ball) puts the hand itself on the anchor, and does not tilt', () => {
  const scene = sceneOf(APART, [{ prop: 'ball', id: 'toy', at: { of: 'nina' } }]);
  const { frames } = framesOf(touchOf({ with: 'toy' }), { scene });
  const { reached } = frames.contacts()[0]!;
  nearWithin(handAt(frames, reached), fofoAnchor(scene, 'nose'), { label: 'hand on the nose', within: 1 });
  assert.equal(frames.at(reached).props.find(({ id }) => id === 'toy')!.tilt, undefined);
});

test('in the wind the flower leans in Nina\'s hand, and its leaned tip stays on Fofo\'s nose (a touch: no wiggle)', () => {
  const scene = sceneOf(APART, [...FLOWER]);
  const events = [{ frame: 0, changes: { touch: touchOf({ kind: 'touch', at: 'nose', with: 'rose' }), wind: { strength: 1 } } }];
  const frames = StageFrames.of({ base: scene, events, ends: [150, 300] }, contextOf(scene));
  for (const at of [frames.contacts()[0]!.reached, 100, 120]) {
    const view = frames.at(at);
    const prop = view.props.find(({ id }) => id === 'rose')!;
    const lean = PropMotions.posesOf(FLOWER_FACTS, prop.motion, propMoment(view, prop, { frame: at, mode: 'standard' }))['']?.rotate ?? 0;
    assert.ok(Math.abs(lean) > 1, `frame ${at}: it leans (${lean}°)`);
    nearWithin(drawnTip(prop, lean), fofoAnchor(scene, 'nose'), { label: `frame ${at}`, within: 2 });
  }
});
