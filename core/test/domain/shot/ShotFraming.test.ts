import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SHOT_ZOOM_CAPS, frameShot, type ShotGeometry } from '../../../src/domain/shot/ShotFraming.ts';
import { withElementAt } from '../../../src/domain/shot/shotSamples.ts';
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
const isWide = (framing: Framing) => framing.zoom === 1 && framing.x === 0 && framing.y === 0;

test('a close frames head and shoulders: the head about 0.5 of the frame height, its drawing in frame, across the middle', () => {
  const a: Figure = { id: 'a', head: Box.of('cabeça de a', { x: 900, y: 200, width: 260, height: 300 }), body: Box.of('a', { x: 880, y: 200, width: 300, height: 800 }) };
  const fit = frameShot(shotOf('close'), geometryOf([a]), { aspect: H16, keepOut: Boxes.empty() });
  const head = framedBox(a.head, fit.framing, H16);
  const [x] = centreOf(head);
  assert.equal(fit.fell, false);
  assert.ok(Math.abs(head.height / 1080 - 0.87 / 1.75) < 0.005, `head share ${head.height / 1080}`);
  assert.ok(Math.abs(x - 960) <= 2, `head centre x ${x}`);
  // The region (the head's drawn reach, 0.3 head, above; 0.45 head below) is centred: the head top sits half the free height plus 0.3 head down.
  assert.ok(Math.abs(head.y - ((1080 - 1.75 * head.height) / 2 + 0.3 * head.height)) <= 2, `head top ${head.y}`);
});

test('a small head is closed at most 2.2', () => {
  const fit = frameShot(shotOf('close'), geometryOf([figure('a', 900, 300)]), { aspect: H16, keepOut: Boxes.empty() });
  assert.equal(fit.framing.zoom, 2.2);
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

const faceFree = (head: Box) => caption9.overlapping(head).length === 0;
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

test('an insert frames its element with 30 % room on each side, filling 0.6 of the height (at most 4)', () => {
  const flower = { id: 'pipa', box: Box.of('flor', { x: 1300, y: 500, width: 78, height: 121 }) };
  const fit = frameShot(shotOf('insert'), { figures: [], elements: [flower] }, { aspect: H16, keepOut: caption16 });
  assert.ok(Math.abs(fit.framing.zoom - (0.6 * 1080) / (1.6 * 121)) < 1e-6, `zoom ${fit.framing.zoom}`);
  assert.ok(inFrame(framedBox(flower.box, fit.framing, H16), H16));
  const apple = { id: 'pipa', box: Box.of('maçã', { x: 1300, y: 500, width: 43, height: 49 }) };
  assert.equal(frameShot(shotOf('insert'), { figures: [], elements: [apple] }, { aspect: H16, keepOut: caption16 }).framing.zoom, 4);
});

test('on a raster background no shot zooms past 2.4 (the image is only about the frame size)', () => {
  const apple = { id: 'pipa', box: Box.of('maçã', { x: 1300, y: 500, width: 43, height: 49 }) };
  const fit = frameShot(shotOf('insert'), { figures: [], elements: [apple] }, { aspect: H16, keepOut: caption16, raster: true });
  assert.equal(fit.framing.zoom, 2.4);
});

test('in an insert a face beside the element is never cut by an edge: wholly in the frame or wholly out, and off the text', () => {
  const flower = { id: 'pipa', box: Box.of('flor', { x: 900, y: 500, width: 78, height: 121 }) };
  const near: Figure = { id: 'b', head: Box.of('cabeça de b', { x: 980, y: 380, width: 260, height: 300 }), body: Box.of('b', { x: 980, y: 380, width: 260, height: 600 }) };
  const fit = frameShot(shotOf('insert'), { figures: [near], elements: [flower] }, { aspect: H16, keepOut: caption16 });
  const head = framedBox(near.head, fit.framing, H16);
  const screen = Box.of('quadro', { x: 0, y: 0, width: H16.width(), height: H16.height() });
  assert.ok(fit.framing.zoom > 1, `zoom ${fit.framing.zoom}`);
  assert.ok(inFrame(head, H16) || !head.overlaps(screen), `head at ${head.x},${head.y}`);
  assert.deepEqual(caption16.overlapping(head), []);
});

test('a keep-out strip down the whole frame over the head: an x shift clears it, the close kept at its zoom', () => {
  const a = figure('a', 900, 300);
  const strip = Boxes.of([Box.of('faixa', { x: 700, y: 0, width: 300, height: 1080 })]);
  const fit = frameShot(shotOf('close'), geometryOf([a]), { aspect: H16, keepOut: strip });
  const head = framedBox(a.head, fit.framing, H16);
  assert.deepEqual(strip.overlapping(head), []);
  assert.ok(inFrame(head, H16));
  assert.equal(fit.fell, false);
  assert.equal(fit.framing.zoom, 2.2);
});

test('a face beside the subject may be cut by the top or bottom edge, never under the text', () => {
  const [a, b] = [figure('a', 900, 300), figure('b', 1150, 520)];
  const fit = frameShot(shotOf('close'), geometryOf([a, b]), { aspect: H16, keepOut: caption16 });
  const other = framedBox(b.head, fit.framing, H16);
  assert.equal(fit.fell, false);
  assert.equal(fit.framing.zoom, 2.2);
  assert.deepEqual(caption16.overlapping(other), []);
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

test('zooming out stops at the closest clear zoom, not only on the 0.9 steps', () => {
  // Text above y 400 and from y 691: a 140-px head fits the band (1 px clear each side) up to zoom 2.064; the cap 2.2 does not, the step 1.98 does.
  const a = figure('a', 900, 450);
  const bands = Boxes.of([Box.of('topo', { x: 0, y: 0, width: 1920, height: 400 }), Box.of('base', { x: 0, y: 691, width: 1920, height: 389 })]);
  const fit = frameShot(shotOf('close'), geometryOf([a]), { aspect: H16, keepOut: bands });
  assert.equal(fit.fell, true);
  assert.deepEqual(bands.overlapping(framedBox(a.head, fit.framing, H16)), []);
  assert.ok(fit.framing.zoom > 2.03 && fit.framing.zoom <= 2.065, `zoom ${fit.framing.zoom}`);
});

test('a face sampled at two places is kept off the text over the whole way between them', () => {
  // b walks from x 300 to x 1500 behind a's close at 2.2: both sampled heads land off screen, the way between crosses the text box.
  const [a, there, back] = [figure('a', 900, 300), figure('b', 300, 300), figure('b', 1500, 300)];
  const between = Boxes.of([Box.of('placa', { x: 200, y: 400, width: 100, height: 100 })]);
  const fit = frameShot(shotOf('close'), geometryOf([a, there, back]), { aspect: H16, keepOut: between });
  const left = framedBox(there.head, fit.framing, H16);
  const right = framedBox(back.head, fit.framing, H16);
  const way = Box.of('caminho', { x: left.x, y: left.y, width: right.x + right.width - left.x, height: left.height });
  assert.deepEqual(between.overlapping(way), [], `zoom ${fit.framing.zoom}`);
});

test('W2: an insert on a cat walking across the caption line keeps its face off the caption all along, not only at its moment', () => {
  // The cat's moment is high (y 300); on the way it walks with its head at y 480, which a 4× insert would put on the caption.
  const at = (y: number) => ({ id: 'cat', box: Box.of('gato', { x: 900, y, width: 200, height: 160 }), head: Box.of('cabeça do gato', { x: 950, y, width: 100, height: 80 }) });
  const geometry = withElementAt({ figures: [], elements: [at(300), at(480), at(300)] }, { figures: [], elements: [at(300)] }, 'cat');
  const fit = frameShot({ type: 'insert', who: ['cat'] }, geometry, { aspect: H16, keepOut: caption16 });
  const screen = Box.of('quadro', { x: 0, y: 0, width: 1920, height: 1080 });
  for (const y of [300, 480]) {
    const head = framedBox(at(y).head, fit.framing, H16);
    assert.ok(!head.overlaps(screen) || caption16.overlapping(head).length === 0, `head from y ${y} at ${head.y} (zoom ${fit.framing.zoom})`);
  }
  assert.ok(fit.framing.zoom > 1, 'still an insert');
});

test('a head whose drawing passes the stage edge (a character standing at the edge) still gets its close: no frame shows past the stage', () => {
  // b's head ends 10 px from the right edge of the 9:16 stage: its drawn reach (0.3 a side) passes the edge; a stands far left.
  const b: Figure = { id: 'b', head: Box.of('cabeça de b', { x: 830, y: 650, width: 240, height: 200 }), body: Box.of('b', { x: 830, y: 650, width: 240, height: 440 }) };
  const a: Figure = { id: 'a', head: Box.of('cabeça de a', { x: 20, y: 950, width: 300, height: 250 }), body: Box.of('a', { x: 20, y: 950, width: 300, height: 550 }) };
  const fit = frameShot({ type: 'close', who: ['b'] }, { figures: [a, b], elements: [] }, { aspect: V9, keepOut: Boxes.empty() });
  assert.equal(fit.fell, false, `zoom ${fit.framing.zoom}`);
  assert.ok(fit.framing.zoom >= 1.8, `zoom ${fit.framing.zoom}`);
});
