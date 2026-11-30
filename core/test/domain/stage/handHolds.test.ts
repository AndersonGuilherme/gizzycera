import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { ScenarioScene } from '../../../src/domain/script/Scene.ts';
import type { MoveJson } from '../../../src/domain/script/StageElements.ts';
import { nearArm, withPartnerMoves } from '../../../src/domain/stage/handHolds.ts';
import { SCREEN_MARGIN } from '../../../src/domain/stage/screenMargin.ts';
import { StageState } from '../../../src/domain/stage/StageState.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';

// Task 9: holding hands persists in the stage state until a release, a new scene or a hug with someone else, and a walk
// on either partner walks both, side by side.
const WIDE = AspectRatio.of('16:9');
const SCENE: ScenarioScene = {
  type: 'scenario', background: { vector: 'field' },
  characters: [
    { character: 'nina', position: { x: 0.3, y: 0.76 } },
    { character: 'fofo', position: { x: 0.5, y: 0.76 } },
    { character: 'pino', position: { x: 0.8, y: 0.76 } },
  ],
};
const HELD = { scene: SCENE, aspect: WIDE, bonds: [['nina', 'fofo'] as const] };
const walk: MoveJson = { who: 'nina', path: 'points', points: [{ x: 0.4, y: 0.7 }, { x: 0.6, y: 0.76 }] };

const near = (actual: number, expected: number) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} vs ${expected}`);

test('a walk on Nina, holding Fofo 0.2 frame-widths to her right, adds a Fofo walk ending 0.2 to the right of Nina\'s end', () => {
  const moves = withPartnerMoves([walk], HELD.bonds, HELD);
  assert.equal(moves.length, 2);
  assert.deepEqual(moves[0], walk);
  const [fofo] = moves.slice(1);
  assert.equal(fofo!.who, 'fofo');
  assert.equal(fofo!.path, 'points');
  near(fofo!.points![0]!.x, 0.6);
  assert.equal(fofo!.points![0]!.y, 0.7);
  near(fofo!.points!.at(-1)!.x, 0.8);
  assert.equal(fofo!.points!.at(-1)!.y, 0.76);
});

test('calling it twice adds nothing more: a partner that already moves gets no copy', () => {
  const once = withPartnerMoves([walk], HELD.bonds, HELD);
  assert.deepEqual(withPartnerMoves(once, HELD.bonds, HELD), once);
});

test('an exit-right on Nina adds an exit-right for Fofo; an enter goes beside its mover\'s spot, the pair offset apart', () => {
  assert.deepEqual(withPartnerMoves([{ who: 'nina', path: 'exit-right' }], HELD.bonds, HELD), [{ who: 'nina', path: 'exit-right' }, { who: 'fofo', path: 'exit-right' }]);
  const [own, copy] = withPartnerMoves([{ who: 'fofo', path: 'enter-left', to: { x: 0.6, y: 0.76 } }], HELD.bonds, HELD);
  assert.deepEqual(own, { who: 'fofo', path: 'enter-left', to: { x: 0.6, y: 0.76 } });
  assert.deepEqual([copy!.who, copy!.path, copy!.to && typeof copy!.to === 'object' && copy!.to.y], ['nina', 'enter-left', 0.76]);
  near((copy!.to as { x: number }).x, 0.4);
  const [, named] = withPartnerMoves([{ who: 'fofo', path: 'enter-left', to: 'center' }], HELD.bonds, HELD);
  assert.equal(typeof named!.to, 'object', 'a named spot becomes a point beside it');
  near((named!.to as { x: number }).x, 0.3);
});

test('an arc, a fall, a bounce or a fly-across on a partner is not copied (the check reports it)', () => {
  for (const path of ['arc', 'fall', 'bounce', 'fly-across'] as const) {
    assert.deepEqual(withPartnerMoves([{ who: 'nina', path, to: 'center' }], HELD.bonds, HELD), [{ who: 'nina', path, to: 'center' }]);
  }
});

test('without a bond nothing is added', () => {
  assert.deepEqual(withPartnerMoves([walk], [], { scene: SCENE, aspect: WIDE }), [walk]);
});

test('the near arm is the one on the partner\'s side: the right one when facing it, the left one when facing away', () => {
  assert.equal(nearArm({ x: 100, y: 0 }, { x: 300, y: 0 }, 1), 'right');
  assert.equal(nearArm({ x: 100, y: 0 }, { x: 300, y: 0 }, -1), 'left');
  assert.equal(nearArm({ x: 300, y: 0 }, { x: 100, y: 0 }, -1), 'right');
  assert.equal(nearArm({ x: 300, y: 0 }, { x: 100, y: 0 }, 1), 'left');
});

const state = () => StageState.of(SCENE, WIDE);
const holding = () => state().apply({ holdHands: { between: ['nina', 'fofo'] } });

test('holding hands is kept until a release drops it; holding again adds no second bond', () => {
  assert.deepEqual(holding().bonds(), [['nina', 'fofo']]);
  assert.deepEqual(holding().apply({ holdHands: { between: ['fofo', 'nina'] } }).bonds(), [['nina', 'fofo']]);
  assert.deepEqual(holding().apply({ release: ['fofo', 'nina'] }).bonds(), []);
  assert.deepEqual(holding().apply({ release: ['fofo', 'nina'] }).problems(), []);
});

test('a new scene has no bonds', () => {
  assert.ok(holding().bonds().length > 0);
  assert.deepEqual(StageState.of(holding().toScene(), WIDE).bonds(), []);
});

test('a hug with Pino removes the Nina–Fofo bond; a hug between the two keeps it', () => {
  assert.deepEqual(holding().apply({ hug: { between: ['nina', 'pino'] } }).bonds(), []);
  assert.deepEqual(holding().apply({ hug: { between: ['nina', 'fofo'] } }).bonds(), [['nina', 'fofo']]);
});

test('a walk on Nina while holding hands leaves Fofo 0.2 to her right; an exit takes both off', () => {
  const walked = holding().apply({ moves: [walk] }).toScene();
  const fofo = walked.characters.find(({ character }) => character === 'fofo')!.position as { x: number };
  near(fofo.x, 0.8);
  const gone = holding().apply({ moves: [{ who: 'nina', path: 'exit-right' }] });
  assert.deepEqual(gone.toScene().characters.map(({ character }) => character), ['pino']);
  assert.deepEqual(gone.problems(), []);
});

test('the same line\'s own move of the partner wins over a copy', () => {
  const own: MoveJson = { who: 'fofo', path: 'points', points: [{ x: 0.1, y: 0.76 }] };
  const walked = holding().apply({ moves: [walk, own] }).toScene();
  assert.deepEqual(walked.characters.find(({ character }) => character === 'fofo')!.position, { x: 0.1, y: 0.76 });
});

test('an exit lets go: the pair leaves holding hands, and is not holding them when it comes back', () => {
  const gone = holding().apply({ moves: [{ who: 'nina', path: 'exit-right' }] });
  assert.deepEqual(gone.bonds(), []);
  const back = gone.apply({ moves: [{ who: 'nina', path: 'enter-left', to: 'left' }] });
  assert.deepEqual(back.bonds(), []);
});

test('a chain is not held: one already holding a hand keeps that bond only (the check reports it)', () => {
  assert.deepEqual(holding().apply({ holdHands: { between: ['fofo', 'pino'] } }).bonds(), [['nina', 'fofo']]);
  assert.deepEqual(holding().apply({ holdHands: { between: ['pino', 'nina'] } }).bonds(), [['nina', 'fofo']]);
  assert.deepEqual(holding().apply({ release: ['nina', 'fofo'], holdHands: { between: ['fofo', 'pino'] } }).bonds(), [['fofo', 'pino']]);
});

test('one busy in the line\'s touch or high-five does not take hands in that line', () => {
  const pair = { between: ['nina', 'fofo'] as const };
  assert.deepEqual(state().apply({ touch: { by: 'nina', target: 'pino', kind: 'touch' }, holdHands: pair }).bonds(), []);
  assert.deepEqual(state().apply({ highFive: { between: ['fofo', 'pino'] }, holdHands: pair }).bonds(), []);
  assert.deepEqual(state().apply({ highFive: { between: ['fofo', 'pino'] }, touch: { by: 'pino', target: 'nina', kind: 'touch' }, holdHands: pair }).bonds(), [], 'the touch keeps pino and nina');
  assert.deepEqual(state().apply({ touch: { by: 'pino', target: 'pino', kind: 'touch' }, holdHands: pair }).bonds(), [['nina', 'fofo']]);
});

// Final review: the partner's copy keeps its offset only while that stays on screen; past an edge it stops at the margin.
test('a copied walk or entrance that would take the partner off screen stops at the frame margin', () => {
  const [, fofo] = withPartnerMoves([{ who: 'nina', path: 'points', points: [{ x: 0.5, y: 0.76 }, { x: 0.9, y: 0.76 }] }], HELD.bonds, HELD);
  near(fofo!.points![0]!.x, 0.7);
  near(fofo!.points![1]!.x, 1 - SCREEN_MARGIN);
  const [, nina] = withPartnerMoves([{ who: 'fofo', path: 'enter-left', to: { x: 0.1, y: 0.76 } }], HELD.bonds, HELD);
  near((nina!.to as { x: number }).x, SCREEN_MARGIN);
});
