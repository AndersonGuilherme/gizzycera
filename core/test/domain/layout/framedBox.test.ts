import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Box } from '../../../src/domain/layout/Box.ts';
import { framedBox } from '../../../src/domain/layout/framedBox.ts';
import { Framing } from '../../../src/domain/camera/Framing.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';

const wide = AspectRatio.of('16:9');
const head = Box.of('cabeça de ana', { x: 860, y: 340, width: 200, height: 100 });

test('the neutral framing leaves a box where it is', () => {
  const box = framedBox(head, Framing.neutral(), wide);
  assert.deepEqual([box.x, box.y, box.width, box.height, box.label], [860, 340, 200, 100, 'cabeça de ana']);
});
test('a zoom grows the box around the center of the frame, and the offset moves it by a share of the frame', () => {
  const zoomed = framedBox(head, Framing.of({ zoom: 2, x: 0, y: 0, rotation: 0 }), wide);
  assert.deepEqual([zoomed.x, zoomed.y, zoomed.width, zoomed.height], [760, 140, 400, 200]);
  const moved = framedBox(head, Framing.of({ zoom: 2, x: 0.1, y: -0.1, rotation: 0 }), wide);
  assert.deepEqual([moved.x, moved.y], [760 + 192, 140 - 108]);
});
