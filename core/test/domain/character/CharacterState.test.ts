import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CharacterState } from '../../../src/domain/character/CharacterState.ts';

test('keeps what defines the character in the frame', () => {
  const state = CharacterState.of({
    pose: 'wave', expression: 'happy', look: 'camera', speaking: true, viseme: 'A', opening: 0.8, blink: 0,
    body: { y: -1, rotation: 0.2, scale: 1.004 },
  });
  assert.equal(state.pose(), 'wave');
  assert.equal(state.expression(), 'happy');
  assert.equal(state.gaze(), 'camera');
  assert.ok(state.isSpeaking());
  assert.equal(state.viseme(), 'A');
  assert.equal(state.opening(), 0.8);
  assert.equal(state.eyeClosure(), 0);
  assert.equal(state.bodyOffset().y, -1);
});
test('without a video time (sheets, stills) the state sits at second 0', () => {
  const state = CharacterState.of({
    pose: 'wave', expression: 'happy', look: 'camera', speaking: true, viseme: 'A', opening: 0.8, blink: 0, body: { y: 0, rotation: 0, scale: 1 },
  });
  assert.equal(state.videoSeconds(), 0);
});

test('withPose keeps everything but the pose', () => {
  const state = CharacterState.of({ pose: 'neutral', expression: 'happy', look: 'camera', speaking: true, viseme: 'A', opening: 0.5, blink: 0, body: { y: 1, rotation: 0, scale: 1 }, seconds: 3 });
  const pointing = state.withPose('point');
  assert.equal(pointing.pose(), 'point'); assert.equal(pointing.expression(), 'happy'); assert.equal(pointing.viseme(), 'A'); assert.equal(pointing.videoSeconds(), 3);
});

const plain = () => CharacterState.of({ pose: 'neutral', expression: 'happy', look: 'camera', speaking: false, viseme: 'X', opening: 0, blink: 0, body: { y: 2, rotation: 1, scale: 1.02 } });

test('without an overlay the state has no arm overrides and no head tilt offset, and keeps its own body', () => {
  const state = plain();
  assert.deepEqual([state.armOverrides(), state.headTiltOffset(), state.expression()], [[], 0, 'happy']);
  assert.deepEqual(state.bodyOffset(), { y: 2, rotation: 1, scale: 1.02 });
});

test('an overlay\'s expression wins, its body offsets add (the scale multiplies) and its arms and tilt are read back', () => {
  const arms = [{ arm: 'right', blend: 1, hand: 'open', angles: { shoulder: 30, elbow: 10 } }] as const;
  const state = plain().withOverlay({ arms, expression: 'surprised', body: { y: -3, rotation: 2, scale: 1.5 }, headTilt: 4 });
  assert.equal(state.expression(), 'surprised');
  assert.deepEqual(state.bodyOffset(), { y: -1, rotation: 3, scale: 1.02 * 1.5 });
  assert.deepEqual([state.armOverrides(), state.headTiltOffset()], [arms, 4]);
  assert.equal(plain().withOverlay({ headTilt: 1 }).expression(), 'happy');
  assert.equal(state.withPose('point').headTiltOffset(), 4);
});
