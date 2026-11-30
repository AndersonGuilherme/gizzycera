import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HandReach } from '../../../src/domain/character/HandReach.ts';
import { REACH_SHARE, ReachSolver, armLength } from '../../../src/domain/character/ReachSolver.ts';
import type { Point } from '../../../src/domain/script/SceneElements.ts';

const GIZZY = { shoulder: { x: 260, y: 318 }, upper: 88, fore: 94, turn: 1 } as const;
const LIA = { shoulder: { x: 266, y: 306 }, upper: 52, fore: 62, turn: -1 } as const;
const close = (a: Point, b: Point, within = 0.5) => Math.hypot(a.x - b.x, a.y - b.y) < within;

test('a reachable target is met by the hand, for both turn conventions', () => {
  for (const [chain, target] of [[GIZZY, { x: 380, y: 250 }], [LIA, { x: 320, y: 260 }]] as const) {
    const solution = ReachSolver.solve(chain, target);
    assert.equal(solution.reached, true);
    assert.ok(close(HandReach.of(solution.angles, chain), target));
    assert.ok(close(solution.hand, target));
  }
});

test('the elbow bends down: it sits below the shoulder–target line', () => {
  for (const [chain, target] of [[GIZZY, { x: 380, y: 250 }], [LIA, { x: 320, y: 260 }]] as const) {
    const { angles } = ReachSolver.solve(chain, target);
    const a = (-chain.turn * angles.shoulder * Math.PI) / 180;
    const elbow = { x: chain.shoulder.x - chain.upper * Math.sin(a), y: chain.shoulder.y + chain.upper * Math.cos(a) };
    const slope = (target.y - chain.shoulder.y) / (target.x - chain.shoulder.x);
    const lineY = chain.shoulder.y + slope * (elbow.x - chain.shoulder.x);
    assert.ok(elbow.y > lineY);
  }
});

test('beyond reach: the hand stops at full length on the line to the target', () => {
  const solution = ReachSolver.solve(GIZZY, { x: 700, y: 318 });
  assert.equal(solution.reached, false);
  assert.ok(close(solution.hand, { x: 260 + 182, y: 318 }));
});

test('a target on the shoulder gives finite angles, never NaN', () => {
  for (const chain of [GIZZY, LIA]) {
    const { angles, reached } = ReachSolver.solve(chain, chain.shoulder);
    assert.equal(reached, false);
    assert.ok(Number.isFinite(angles.shoulder) && Number.isFinite(angles.elbow));
  }
});

test('a target inside the minimum is pushed out along its direction', () => {
  const chain = { ...GIZZY, upper: 100, fore: 60 };
  const solution = ReachSolver.solve(chain, { x: 260, y: 318 + 10 });
  assert.equal(solution.reached, false);
  assert.ok(solution.hand.y > 318 + 10 && Math.abs(solution.hand.x - 260) < 0.5);
});

test('the elbow never bends past 150°', () => {
  const cases = [GIZZY, LIA].flatMap((chain) => Array.from({ length: 72 }, (_, step) => ({ chain, step })));
  for (const { chain, step } of cases) {
    const a = (step * 5 * Math.PI) / 180;
    const target = { x: chain.shoulder.x + 40 * Math.cos(a), y: chain.shoulder.y + 40 * Math.sin(a) };
    const { angles } = ReachSolver.solve(chain, target);
    assert.ok(Math.abs(angles.elbow) <= 150 + 1e-9, `elbow ${angles.elbow}`);
  }
});

test('85% of the arm is the reach share', () => assert.equal(armLength(GIZZY) * REACH_SHARE, 182 * 0.85));
