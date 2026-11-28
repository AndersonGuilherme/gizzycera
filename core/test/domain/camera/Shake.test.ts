import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CameraMove } from '../../../src/domain/camera/CameraMove.ts';
import { SHAKE_LIMITS } from '../../../src/domain/camera/Shake.ts';
import { Frame } from '../../../src/domain/values/Time.ts';

const FRAMES = Array.from({ length: 60 }, (_empty, frame) => frame);
const shake = (intensity?: number) => CameraMove.of({ type: 'shake', ...(intensity === undefined ? {} : { intensity }) });
const path = (intensity: number | undefined, field: 'x' | 'y' | 'rotation') => FRAMES.map((frame) => shake(intensity).framingAt(0, Frame.of(frame))[field]);

function reversals(values: readonly number[]): number {
  const steps = values.slice(1).map((value, index) => value - values[index]!).filter((step) => Math.abs(step) > 1e-12);
  return steps.slice(1).filter((step, index) => Math.sign(step) !== Math.sign(steps[index]!)).length;
}

test('the safe shake moves less than 1% of the frame, even when a project asks for more', () => {
  const rest = shake(1).framingAt(0, Frame.of(59));
  const cases = [1, 5, 100].flatMap((intensity) => (['x', 'y'] as const).map((field) => ({ intensity, field })));
  for (const { intensity, field } of cases) {
    const largest = Math.max(...path(intensity, field).map((value) => Math.abs(value - rest[field])));
    assert.ok(largest <= 0.01, `${field} at intensity ${intensity} moved ${largest}`);
    assert.ok(largest > 0.003, `${field} still moves at intensity ${intensity}`);
  }
  assert.ok(Math.max(...path(100, 'rotation').map(Math.abs)) <= SHAKE_LIMITS.degrees);
  assert.ok(SHAKE_LIMITS.degrees <= 0.5);
});

test('the safe shake is over in half a second and the camera rests on its base framing', () => {
  const settled = Math.ceil(SHAKE_LIMITS.seconds * 30);
  assert.ok(SHAKE_LIMITS.seconds <= 0.5);
  const rest = shake().framingAt(0, Frame.of(settled));
  for (const frame of [settled, settled + 1, 45, 300]) {
    assert.deepEqual({ ...shake().framingAt(0.9, Frame.of(frame)) }, { ...rest });
  }
  assert.equal(rest.rotation, 0);
  assert.ok(rest.zoom > 1, 'the base framing keeps room for the sway');
});

test('the safe shake sways smoothly: at most 3 reversals of direction in any second, no jitter', () => {
  for (const field of ['x', 'y', 'rotation'] as const) {
    assert.ok(reversals(path(1, field)) <= 3, `${field}: ${reversals(path(1, field))} reversals`);
  }
});

test('the safe shake starts and ends at rest (eased in and out) and is the same in every render', () => {
  const start = shake().framingAt(0, Frame.of(0));
  const rest = shake().framingAt(0, Frame.of(59));
  assert.deepEqual([start.x, start.y, start.rotation], [rest.x, rest.y, 0]);
  assert.deepEqual({ ...shake(0.7).framingAt(0, Frame.of(5)) }, { ...shake(0.7).framingAt(0, Frame.of(5)) });
});
