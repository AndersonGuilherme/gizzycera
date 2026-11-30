import { test } from 'node:test';
import assert from 'node:assert/strict';
import { frameShot, type ShotGeometry } from '../../../src/domain/shot/ShotFraming.ts';
import { Box } from '../../../src/domain/layout/Box.ts';
import { Boxes } from '../../../src/domain/layout/Boxes.ts';
import { framedBox } from '../../../src/domain/layout/framedBox.ts';
import type { Figure } from '../../../src/domain/layout/CharacterCover.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';

const H16 = AspectRatio.HORIZONTAL;
const caption = Boxes.of([Box.of('legenda', { x: 160, y: 900, width: 1600, height: 140 })]);
const nina: Figure = {
  id: 'nina',
  head: Box.of('cabeça de nina', { x: 900, y: 300, width: 120, height: 140 }),
  body: Box.of('nina', { x: 900, y: 300, width: 120, height: 520 }),
};
// A cat at nina's feet: a medium aimed at nina (zoom 1.7) would put its head on the caption (framed y ≈ 909).
const catHead = Box.of('cabeça de cat', { x: 1000, y: 660, width: 100, height: 80 });
const cat = { id: 'cat', box: Box.of('animal cat', { x: 960, y: 640, width: 180, height: 160 }), head: catHead };

test('a medium on a character with a cat beside it never puts the cat head under the caption', () => {
  const geometry: ShotGeometry = { figures: [nina], elements: [cat] };
  const fit = frameShot({ type: 'medium', who: ['nina'] }, geometry, { aspect: H16, keepOut: caption });
  const head = framedBox(catHead, fit.framing, H16);
  assert.deepEqual(caption.overlapping(head), [], `cat head framed at y ${head.y} (zoom ${fit.framing.zoom})`);
  const face = framedBox(nina.head, fit.framing, H16);
  assert.ok(face.y >= 0 && face.y + face.height <= 1080 && face.x >= 0 && face.x + face.width <= 1920, 'nina\'s head is wholly in the frame');
});

test('an element without a head (a prop) is not a face: the medium stays as asked', () => {
  const kite = { id: 'pipa', box: catHead };
  const fit = frameShot({ type: 'medium', who: ['nina'] }, { figures: [nina], elements: [kite] }, { aspect: H16, keepOut: caption });
  assert.equal(fit.fell, false);
  assert.equal(fit.framing.zoom, 1.7);
});
