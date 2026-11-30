import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Framing } from '../../../src/domain/camera/Framing.ts';
import { Box } from '../../../src/domain/layout/Box.ts';
import { framedBox } from '../../../src/domain/layout/framedBox.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';

const move = Framing.of({ zoom: 1.3, x: 0.1, y: -0.12, rotation: 2 });
const shot = Framing.of({ zoom: 2, x: -0.4, y: 0.3, rotation: 0 });

const near = (actual: number, expected: number) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} ≠ ${expected}`);
const sameFraming = (actual: Framing, expected: Framing) => {
  near(actual.zoom, expected.zoom);
  near(actual.x, expected.x);
  near(actual.y, expected.y);
  near(actual.rotation, expected.rotation);
};

test('inside: the neutral framing inside a shot is the shot, a move inside the neutral one is the move', () => {
  sameFraming(Framing.neutral().inside(shot), shot);
  sameFraming(move.inside(Framing.neutral()), move);
});

test('inside multiplies the zooms, scales the offset by the shot zoom and adds the rotations', () => {
  const nested = move.inside(shot);
  near(nested.zoom, 2.6);
  near(nested.x, -0.4 + 2 * 0.1);
  near(nested.y, 0.3 + 2 * -0.12);
  near(nested.rotation, 2);
});

test('a box framed by a move inside a shot lands where framing it by the move, then by the shot, puts it', () => {
  for (const aspect of [AspectRatio.HORIZONTAL, AspectRatio.VERTICAL]) {
    const box = Box.of('b', { x: 700, y: 400, width: 120, height: 140 });
    const once = framedBox(box, move.inside(shot), aspect);
    const twice = framedBox(framedBox(box, move, aspect), shot, aspect);
    near(once.x, twice.x);
    near(once.y, twice.y);
    near(once.width, twice.width);
    near(once.height, twice.height);
  }
});
