import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MOTION_LIMITS } from '../../../src/domain/camera/MotionMode.ts';
import { SceneCamera } from '../../../src/domain/scenario/SceneCamera.ts';
import { Placement } from '../../../src/domain/scenario/Placement.ts';
import type { CameraMoveJson } from '../../../src/domain/script/SceneElements.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';
import type { MotionMode } from '../../../src/domain/camera/MotionMode.ts';

const HORIZONTAL = AspectRatio.of('16:9');
const spots = Placement.for([{ character: 'ana', position: 'left' }, { character: 'bia', position: 'right' }], HORIZONTAL);

function framings(json: CameraMoveJson, frames: number, motion: MotionMode = 'standard') {
  const camera = SceneCamera.of(json, { spots, aspect: HORIZONTAL }, motion);
  return Array.from({ length: frames }, (_empty, frame) => camera.framingAt({ frame, frames }));
}

function peakPerSecond(list: ReturnType<typeof framings>, measure: (a: (typeof list)[number], b: (typeof list)[number]) => number): number {
  return Math.max(...list.slice(1).map((framing, index) => measure(framing, list[index]!) * 30));
}
const zoomStep = (a: { zoom: number }, b: { zoom: number }) => Math.abs(a.zoom - b.zoom);
const panStep = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

test('the standard limits are calm: zoom and pan speeds capped per second, gentle is about half', () => {
  assert.ok(MOTION_LIMITS.standard.zoomPerSecond <= 0.25);
  assert.ok(MOTION_LIMITS.standard.panPerSecond <= 0.25);
  assert.ok(MOTION_LIMITS.gentle.zoomPerSecond <= MOTION_LIMITS.standard.zoomPerSecond / 2);
  assert.ok(MOTION_LIMITS.gentle.panPerSecond <= MOTION_LIMITS.standard.panPerSecond / 2);
  assert.equal(MOTION_LIMITS.standard.shake, true);
  assert.equal(MOTION_LIMITS.gentle.shake, false);
});

test('a zoom asked in a short scene is slowed to the cap instead of rushing (it may not reach its end)', () => {
  const list = framings({ type: 'zoom-in', to: { zoom: 2, x: 0, y: 0 } }, 30);
  assert.ok(peakPerSecond(list, zoomStep) <= MOTION_LIMITS.standard.zoomPerSecond + 1e-6);
  assert.ok(list.at(-1)!.zoom < 2);
});

test('a zoom with time enough still reaches its end, eased in and out', () => {
  const list = framings({ type: 'zoom-in' }, 300);
  assert.ok(Math.abs(list.at(-1)!.zoom - 1.3) < 1e-9);
  assert.ok(zoomStep(list[1]!, list[0]!) < zoomStep(list[150]!, list[149]!) / 10, 'starts slowly');
});

test('pan and follow are capped too (frame fractions per second)', () => {
  const pan = framings({ type: 'pan', from: { zoom: 1.6, x: -0.3, y: 0 }, to: { zoom: 1.6, x: 0.3, y: 0 } }, 45);
  assert.ok(peakPerSecond(pan, panStep) <= MOTION_LIMITS.standard.panPerSecond + 1e-6);
  const follow = framings({ type: 'follow', target: 'ana' }, 20);
  assert.ok(peakPerSecond(follow, panStep) <= MOTION_LIMITS.standard.panPerSecond + 1e-6);
  assert.ok(peakPerSecond(follow, zoomStep) <= MOTION_LIMITS.standard.zoomPerSecond + 1e-6);
});

test('gentle motion: the same move goes slower, the easing is always smooth and a shake keeps the camera still', () => {
  const standard = framings({ type: 'zoom-in' }, 60);
  const gentle = framings({ type: 'zoom-in', easing: 'linear' }, 60, 'gentle');
  assert.ok(peakPerSecond(gentle, zoomStep) <= MOTION_LIMITS.gentle.zoomPerSecond + 1e-6);
  assert.ok(gentle.at(-1)!.zoom < standard.at(-1)!.zoom);
  assert.ok(zoomStep(gentle[1]!, gentle[0]!) < zoomStep(gentle[30]!, gentle[29]!) / 5, 'linear became smooth');
  const shake = framings({ type: 'shake', intensity: 1 }, 30, 'gentle');
  assert.ok(shake.every((framing) => framing.x === shake[0]!.x && framing.y === shake[0]!.y && framing.rotation === 0));
});

test('the clock counts from when the camera was set: a move set by a beat starts at its beginning', () => {
  const camera = SceneCamera.of({ type: 'zoom-in' }, { spots, aspect: HORIZONTAL });
  assert.equal(camera.framingAt({ frame: 0, frames: 200 }).zoom, 1);
});
