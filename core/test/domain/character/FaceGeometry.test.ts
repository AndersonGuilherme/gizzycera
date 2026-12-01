import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EXPRESSIONS } from '../../../src/domain/cast/PoseAndExpression.ts';
import { GAZES } from '../../../src/domain/script/Line.ts';
import { FaceGeometry } from '../../../src/domain/character/FaceGeometry.ts';
import { LiaStyleGeometry } from '../../../src/domain/character/LiaStyleGeometry.ts';

test('the angry expression lowers the brows toward the center', () => {
  const { brows } = FaceGeometry.for('angry');
  assert.ok(brows.left.innerAngle > 0);
  assert.ok(brows.right.innerAngle > 0);
});

test('worried and scared raise the inner end of the brows', () => {
  for (const expression of ['worried', 'scared'] as const) {
    assert.ok(FaceGeometry.for(expression).brows.left.innerAngle < 0, expression);
  }
});

test('surprise raises the brows above neutral and opens the mouth', () => {
  const surprised = FaceGeometry.for('surprised');
  const neutral = FaceGeometry.for('neutral');
  assert.ok(surprised.brows.left.height < neutral.brows.left.height);
  assert.ok(surprised.mouth.opening > 0);
  assert.equal(neutral.mouth.opening, 0);
});

test('confused and skeptical are asymmetric', () => {
  for (const expression of ['confused', 'skeptical'] as const) {
    const { left, right } = FaceGeometry.for(expression).brows;
    assert.notDeepEqual(left, right, expression);
  }
});

test('happy smiles and worried does not', () => {
  assert.ok(FaceGeometry.for('happy').mouth.curve > 0);
  assert.ok(FaceGeometry.for('worried').mouth.curve < 0);
});

test('every expression has a geometry and they are all different', () => {
  const faces = EXPRESSIONS.map((expression) => JSON.stringify(FaceGeometry.for(expression)));
  assert.equal(new Set(faces).size, EXPRESSIONS.length);
});

test('looking at the camera centers the pupil; looking at the other goes to the facing side', () => {
  assert.deepEqual(FaceGeometry.gaze('camera'), { x: 0, y: 0 });
  assert.ok(FaceGeometry.gaze('other').x > 0);
  for (const gaze of GAZES) {
    const { x, y } = FaceGeometry.gaze(gaze);
    assert.ok(Math.abs(x) <= 1 && Math.abs(y) <= 1, gaze);
  }
});

test('eyes: the gaze target adds the expression offset and is clamped to [-1, 1]', () => {
  const thinking = FaceGeometry.eyes('thinking', 'other', 0);
  assert.deepEqual([thinking.pupil.x, thinking.pupil.y], [1, -0.7]);
  const camera = FaceGeometry.eyes('confused', 'camera', 0);
  assert.deepEqual([camera.pupil.x, camera.pupil.y], [0.3, -0.3]);
  assert.equal(FaceGeometry.eyes('surprised', 'camera', 0).pupil.scale, 0.7);
});

test('eyes: a blink closes the upper lid over any expression, but never opens a sleepier lid', () => {
  assert.equal(FaceGeometry.eyes('neutral', 'camera', 1).left.upper, 1);
  assert.equal(FaceGeometry.eyes('skeptical', 'camera', 0.2).left.upper, 0.42);
  assert.equal(FaceGeometry.eyes('happy', 'camera', 0).left.lower, 0.3);
});

test('eyes: the upper lid tilts with the brow, at 60% of its inner angle, per side', () => {
  const angry = FaceGeometry.eyes('angry', 'camera', 0);
  assert.equal(angry.left.tilt, 22 * 0.6);
  const skeptical = FaceGeometry.eyes('skeptical', 'camera', 0);
  assert.equal(skeptical.left.tilt, 14 * 0.6);
  assert.equal(skeptical.right.tilt, 4 * 0.6);
});

test('eyes: the catchlight sits on the upper right of the iris and scales with the pupil, never below its minimum', () => {
  const neutral = FaceGeometry.eyes('neutral', 'camera', 0).pupil.catchlight;
  assert.deepEqual(neutral, { radius: 0.23, x: 0.42, y: -0.42 });
  const excited = FaceGeometry.eyes('excited', 'camera', 0).pupil.catchlight;
  assert.ok(excited.radius > neutral.radius, 'a bigger pupil gets a bigger highlight');
  const scared = FaceGeometry.eyes('scared', 'camera', 0).pupil.catchlight;
  assert.equal(scared.radius, 0.16);
  assert.deepEqual([scared.x, scared.y], [0.42, -0.42], 'the position does not follow the pupil size');
  assert.ok(Math.hypot(scared.x, scared.y) + scared.radius < 1, 'the highlight stays inside the iris');
});

// Task 6: the touched one's faces.
test('scrunch squeezes the eyes shut and lifts the nose', () => {
  const scrunch = FaceGeometry.for('scrunch');
  assert.ok((scrunch.squeeze ?? 0) >= 0.8);
  assert.ok((scrunch.noseLift ?? 0) < 0);
  assert.ok((FaceGeometry.eyes('scrunch', 'camera', 0).squeeze ?? 0) >= 0.8, 'the eyes know they are squeezed');
});

test('squint-happy narrows the eyes over a smile', () => {
  const squint = FaceGeometry.for('squint-happy');
  assert.ok(Math.max(squint.lids.upper, squint.lids.lower) >= 0.5, 'a lid covers half the eye');
  assert.ok(squint.mouth.curve > 0);
  assert.ok((squint.squeeze ?? 0) < 0.8, 'the eyes stay open');
});

test('every expression has a lia-style face', () => {
  for (const expression of EXPRESSIONS) assert.ok(LiaStyleGeometry.face(expression).mouth !== undefined, expression);
  assert.ok(EXPRESSIONS.includes('scrunch') && EXPRESSIONS.includes('squint-happy'));
});

test('sad droops the mouth and raises the inner brows, eyes down', () => {
  const sad = FaceGeometry.for('sad');
  assert.ok(sad.mouth.curve < 0 && sad.brows.left.innerAngle < 0 && sad.pupil.offset.y > 0);
});

test('proud smiles with the lids half down and the chin of a satisfied look', () => {
  const proud = FaceGeometry.for('proud');
  assert.ok(proud.mouth.curve > 0 && proud.mouth.opening === 0 && proud.lids.upper >= 0.3);
});

test('embarrassed looks away and down with a small wobbly smile', () => {
  const shy = FaceGeometry.for('embarrassed');
  assert.ok(shy.pupil.offset.x < 0 && shy.pupil.offset.y > 0 && shy.mouth.wave > 0 && shy.mouth.curve > 0);
});
