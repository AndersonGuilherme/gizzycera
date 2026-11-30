import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SHOT_ZOOM_CAPS, frameShot, type ShotGeometry } from '../../../src/domain/shot/ShotFraming.ts';
import { SHOT_TYPES, type ShotType } from '../../../src/domain/shot/ShotType.ts';
import { Framing } from '../../../src/domain/camera/Framing.ts';
import { Box } from '../../../src/domain/layout/Box.ts';
import { Boxes } from '../../../src/domain/layout/Boxes.ts';
import { framedBox } from '../../../src/domain/layout/framedBox.ts';
import type { Figure } from '../../../src/domain/layout/CharacterCover.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';

const H16 = AspectRatio.HORIZONTAL;
const V9 = AspectRatio.VERTICAL;
const caption16 = Boxes.of([Box.of('legenda', { x: 160, y: 900, width: 1600, height: 140 })]);
const caption9 = Boxes.of([Box.of('legenda', { x: 60, y: 1500, width: 960, height: 260 })]);

const figure = (id: string, x: number, y: number): Figure => ({
  id,
  head: Box.of(`cabeça de ${id}`, { x, y, width: 120, height: 140 }),
  body: Box.of(id, { x, y, width: 120, height: 520 }),
});
const prop = { id: 'pipa', box: Box.of('pipa', { x: 1300, y: 200, width: 200, height: 160 }) };
const geometryOf = (figures: Figure[]): ShotGeometry => ({ figures, elements: [prop] });
const whoOf: Record<ShotType, string[]> = { wide: [], close: ['a'], medium: ['a'], two: ['a', 'b'], insert: ['pipa'], reaction: ['a'] };
const shotOf = (type: ShotType) => ({ type, who: whoOf[type] });

const centreOf = (box: Box) => [box.x + box.width / 2, box.y + box.height / 2];
const inFrame = (box: Box, aspect: AspectRatio) =>
  box.x >= -1e-6 && box.y >= -1e-6 && box.x + box.width <= aspect.width() + 1e-6 && box.y + box.height <= aspect.height() + 1e-6;
// A head cut by a side edge is allowed (a close on one character crops the one beside it); never by the top or bottom.
const withinTopAndBottom = (box: Box, aspect: AspectRatio) =>
  box.x + box.width <= 0 || box.x >= aspect.width() || (box.y >= -1e-6 && box.y + box.height <= aspect.height() + 1e-6);
const isWide = (framing: Framing) => framing.zoom === 1 && framing.x === 0 && framing.y === 0;

test('a close frames the head across the middle, with headroom above and the chin room below, zoom at most 2.2', () => {
  const a = figure('a', 900, 300);
  const fit = frameShot(shotOf('close'), geometryOf([a]), { aspect: H16, keepOut: caption16 });
  const [x, y] = centreOf(framedBox(a.head, fit.framing, H16));
  assert.ok(fit.framing.zoom <= 2.2);
  assert.equal(fit.fell, false);
  assert.ok(Math.abs(x - 960) <= 2, `head centre x ${x}`);
  // The region (0.15 head above, 0.6 head below) is centred, so the head centre sits 0.225 head heights above the middle.
  assert.ok(Math.abs(y - (540 - 0.225 * 140 * fit.framing.zoom)) <= 2, `head centre y ${y}`);
});

test('every type frames with zoom from 1 up to its cap', () => {
  const geometry = geometryOf([figure('a', 900, 300), figure('b', 400, 320)]);
  assert.equal(SHOT_ZOOM_CAPS.wide, 1);
  for (const type of SHOT_TYPES) {
    const fit = frameShot(shotOf(type), geometry, { aspect: H16, keepOut: Boxes.empty() });
    assert.ok(fit.framing.zoom >= 1 && fit.framing.zoom <= SHOT_ZOOM_CAPS[type], `${type}: ${fit.framing.zoom}`);
    assert.equal(fit.fell, false, type);
  }
});

test('a head standing lower stays clear of the caption, still as asked', () => {
  const a = figure('a', 900, 640);
  for (const type of ['close', 'medium', 'reaction'] as const) {
    const fit = frameShot(shotOf(type), geometryOf([a]), { aspect: H16, keepOut: caption16 });
    assert.deepEqual(caption16.overlapping(framedBox(a.head, fit.framing, H16)), [], type);
    assert.equal(fit.fell, false, type);
  }
});

test('a keep-out where the head would land: a shift clears it and the shot is kept', () => {
  const a = figure('a', 900, 300);
  const hud = Boxes.of([Box.of('hud', { x: 0, y: 0, width: 1920, height: 400 })]);
  const fit = frameShot(shotOf('close'), geometryOf([a]), { aspect: H16, keepOut: hud });
  const head = framedBox(a.head, fit.framing, H16);
  assert.deepEqual(hud.overlapping(head), []);
  assert.equal(fit.fell, false);
  assert.equal(fit.framing.zoom, 2.2);
});

test('when no shift clears it, the shot zooms out and says it fell', () => {
  const a = figure('a', 900, 300);
  const big = Boxes.of([
    Box.of('texto grande', { x: 0, y: 0, width: 1920, height: 350 }),
    Box.of('legenda', { x: 0, y: 650, width: 1920, height: 430 }),
  ]);
  const fit = frameShot(shotOf('close'), geometryOf([a]), { aspect: H16, keepOut: big });
  assert.deepEqual(big.overlapping(framedBox(a.head, fit.framing, H16)), []);
  assert.ok(inFrame(framedBox(a.head, fit.framing, H16), H16), 'the subject head is not shifted off screen');
  assert.ok(fit.framing.zoom > 1 && fit.framing.zoom < 2.2, `${fit.framing.zoom}`);
  assert.equal(fit.fell, true);
});

test('a head already under the caption falls back to wide', () => {
  const a = figure('a', 900, 860);
  for (const type of ['close', 'medium', 'reaction'] as const) {
    const fit = frameShot(shotOf(type), geometryOf([a]), { aspect: H16, keepOut: caption16 });
    assert.ok(isWide(fit.framing), type);
    assert.equal(fit.fell, true, type);
  }
});

test('a neighbour wholly off screen below the close does not count: the close stays a close', () => {
  const [a, b] = [figure('a', 900, 200), figure('b', 900, 950)];
  const fit = frameShot(shotOf('close'), geometryOf([a, b]), { aspect: H16, keepOut: caption16 });
  assert.ok(framedBox(b.head, fit.framing, H16).y >= 1080, 'the neighbour head is below the frame');
  assert.equal(fit.framing.zoom, 2.2);
  assert.equal(fit.fell, false);
});

test('a two on figures 1200 px apart keeps both whole heads in the frame', () => {
  const [a, b] = [figure('a', 300, 300), figure('b', 1500, 300)];
  const fit = frameShot(shotOf('two'), geometryOf([a, b]), { aspect: H16, keepOut: caption16 });
  assert.ok(fit.framing.zoom > 1);
  assert.ok(inFrame(framedBox(a.head, fit.framing, H16), H16));
  assert.ok(inFrame(framedBox(b.head, fit.framing, H16), H16));
});

const faceFree = (head: Box) => withinTopAndBottom(head, V9) && caption9.overlapping(head).length === 0;
const facesClear = (heads: Box[], type: ShotType) => (type === 'insert' || inFrame(heads[0], V9)) && heads.every(faceFree);
const checkVertical = (y: number, type: ShotType) => {
  const figures = [figure('a', 480, y), figure('b', 200, y + 40)];
  const fit = frameShot(shotOf(type), geometryOf(figures), { aspect: V9, keepOut: caption9 });
  assert.ok(fit.framing.zoom >= 1 && fit.framing.zoom <= SHOT_ZOOM_CAPS[type], `${type} at ${y}`);
  const clear = facesClear(figures.map((one) => framedBox(one.head, fit.framing, V9)), type);
  const fellWide = isWide(fit.framing) && (fit.fell || type === 'wide');
  assert.ok(clear || fellWide, `${type} at ${y}`);
};

test('in 9:16 the same rules hold and a framed head never leaves the frame nor touches the caption', () => {
  for (const y of [400, 900, 1100, 1300, 1450]) SHOT_TYPES.forEach((type) => checkVertical(y, type));
});

test('a close on a head standing over the caption in 9:16 moves the face above it', () => {
  const a = figure('a', 480, 1450);
  const fit = frameShot(shotOf('close'), geometryOf([a]), { aspect: V9, keepOut: caption9 });
  const head = framedBox(a.head, fit.framing, V9);
  assert.deepEqual(caption9.overlapping(head), []);
  assert.ok(inFrame(head, V9));
  assert.ok(fit.framing.zoom > 1, 'kept as a close, not wide');
});

test('the subject sampled over several frames is framed whole', () => {
  const geometry = geometryOf([figure('a', 700, 300), figure('a', 1000, 300)]);
  const fit = frameShot(shotOf('close'), geometry, { aspect: H16, keepOut: Boxes.empty() });
  for (const one of geometry.figures) assert.ok(inFrame(framedBox(one.head, fit.framing, H16), H16));
});

test('an insert frames the element', () => {
  const fit = frameShot(shotOf('insert'), geometryOf([]), { aspect: H16, keepOut: caption16 });
  const [x, y] = centreOf(framedBox(prop.box, fit.framing, H16));
  assert.ok(fit.framing.zoom > 1);
  assert.ok(inFrame(framedBox(prop.box, fit.framing, H16), H16));
  assert.ok(Math.abs(x - 960) <= 2 && Math.abs(y - 540) <= 2, `element centre ${x}, ${y}`);
});

test('a subject with no box gives wide and fell', () => {
  const geometry = geometryOf([figure('a', 900, 300)]);
  for (const shot of [{ type: 'close' as const, who: ['z'] }, { type: 'two' as const, who: ['a', 'z'] }, { type: 'insert' as const, who: ['z'] }]) {
    const fit = frameShot(shot, geometry, { aspect: H16, keepOut: caption16 });
    assert.ok(isWide(fit.framing), shot.type);
    assert.equal(fit.fell, true, shot.type);
  }
});

test('wide is the neutral framing and does not fall', () => {
  const fit = frameShot(shotOf('wide'), geometryOf([figure('a', 900, 860)]), { aspect: H16, keepOut: caption16 });
  assert.ok(isWide(fit.framing));
  assert.equal(fit.fell, false);
});
