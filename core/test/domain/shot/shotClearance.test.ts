import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Framing } from '../../../src/domain/camera/Framing.ts';
import { Box } from '../../../src/domain/layout/Box.ts';
import { Boxes } from '../../../src/domain/layout/Boxes.ts';
import { isClear } from '../../../src/domain/shot/shotClearance.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';

const H16 = AspectRatio.HORIZONTAL;
const scene = { aspect: H16, keepOut: Boxes.of([Box.of('legenda', { x: 160, y: 900, width: 1600, height: 140 })]) };
const head = Box.of('cabeça', { x: 100, y: 300, width: 200, height: 200 });
// Zoom 2: x 0.3 puts the head across the left edge (framed x -184), 0.45 wholly inside (104), 0.1 off screen (-568).
const atZoom = (x: number) => Framing.of({ zoom: 2, x, y: 0, rotation: 0 });

test('the subject must be wholly inside the frame: a sliver on screen is not clear', () => {
  assert.equal(isClear(atZoom(0.3), { subject: [head], faces: [head], scene }), false);
  assert.equal(isClear(atZoom(0.45), { subject: [head], faces: [head], scene }), true);
});

test('a face that is not the subject may be cut by any edge, or be off screen', () => {
  assert.equal(isClear(atZoom(0.3), { subject: [], faces: [head], scene }), true);
  assert.equal(isClear(atZoom(0.1), { subject: [], faces: [head], scene }), true);
});

test('no face on screen may touch the text, the subject\'s or another', () => {
  const low = Box.of('cabeça', { x: 900, y: 700, width: 200, height: 200 });
  assert.equal(isClear(Framing.of({ zoom: 1.2, x: 0, y: 0, rotation: 0 }), { subject: [], faces: [low], scene }), false);
});

test('no edge cuts through a `whole` head (a cast member\'s): wholly inside or off screen is clear, a sliver is not', () => {
  assert.equal(isClear(atZoom(0.3), { subject: [], faces: [head], scene, whole: [head] }), false);
  assert.equal(isClear(atZoom(0.45), { subject: [], faces: [head], scene, whole: [head] }), true);
  assert.equal(isClear(atZoom(0.1), { subject: [], faces: [head], scene, whole: [head] }), true);
});
