import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MEDIA_SCHEMAS } from '../../../src/main/ipc/mediaSchemas.ts';
import { MAXIMUM_IMAGE_BYTES } from '../../../src/shared/scenarios.ts';

test('ids that name files are plain names, never paths', () => {
  assert.equal(MEDIA_SCHEMAS['voices.record'].safeParse({ folder: '/p', lineId: '../1', wav: new Uint8Array(4) }).success, false);
  assert.equal(MEDIA_SCHEMAS['cast.remove'].safeParse({ folder: '/p', id: 'a/b' }).success, false);
  assert.equal(MEDIA_SCHEMAS['voices.record'].safeParse({ folder: '/p', lineId: 'l-1', wav: new Uint8Array(4) }).success, true);
});

test('binary payloads must be bytes and within the limit', () => {
  const upload = MEDIA_SCHEMAS['scenarios.upload'];
  assert.equal(upload.safeParse({ folder: '/p', lineId: '1', bytes: 'iVBORw0' }).success, false);
  assert.equal(upload.safeParse({ folder: '/p', lineId: '1', bytes: new Uint8Array(MAXIMUM_IMAGE_BYTES + 1) }).success, false);
  assert.equal(upload.safeParse({ folder: '/p', lineId: '1', bytes: new Uint8Array(8) }).success, true);
});

test('a character: only its shape and sizes here (core checks the rig and the parameters), no unknown field', () => {
  const character = { id: 'ana', name: 'Ana', rig: 'gizzy', parameters: { skin: 'roxo' }, voice: { id: 'vivian' }, defaultExpression: 'happy' };
  assert.equal(MEDIA_SCHEMAS['cast.save'].safeParse({ folder: '/p', character }).success, true);
  assert.equal(MEDIA_SCHEMAS['cast.save'].safeParse({ folder: '/p', character: { ...character, script: 'x' } }).success, false);
  assert.equal(MEDIA_SCHEMAS['cast.voice'].safeParse({ folder: '/p', voice: { provider: 'azure' } }).success, false);
});

test("a voice's tuning passes (pitch, pace, pause, emotion) within core's ranges: editing a file never drops it", () => {
  const character = { id: 'ana', name: 'Ana', rig: 'gizzy', parameters: {}, voice: { id: 'vivian', pitch: -2 }, defaultExpression: 'happy' };
  assert.equal(MEDIA_SCHEMAS['cast.save'].safeParse({ folder: '/p', character }).success, true);
  assert.equal(MEDIA_SCHEMAS['cast.save'].safeParse({ folder: '/p', character: { ...character, voice: { id: 'vivian', pitch: 9 } } }).success, false);
  assert.equal(MEDIA_SCHEMAS['cast.sample'].safeParse({ folder: '/p', voice: { id: 'vivian', pitch: 1 }, text: 'Oi' }).success, true);
  const voice = { provider: 'qwen', model: '1.7b', pace: 1.1, linePause: 0.4, emotion: true };
  assert.equal(MEDIA_SCHEMAS['cast.voice'].safeParse({ folder: '/p', voice }).success, true);
  assert.equal(MEDIA_SCHEMAS['cast.voice'].safeParse({ folder: '/p', voice: { ...voice, pace: 3 } }).success, false);
});

test('a new character on a rig: the rig is a plain id and its parameters plain values', () => {
  const add = MEDIA_SCHEMAS['cast.add'];
  assert.equal(add.safeParse({ folder: '/p', id: 'mia', name: 'Mia', rig: 'quadruped', parameters: { animal: 'cat' } }).success, true);
  assert.equal(add.safeParse({ folder: '/p', id: 'mia', rig: '../x' }).success, false);
  assert.equal(add.safeParse({ folder: '/p', id: 'mia', rig: 'quadruped', parameters: { animal: { nested: true } } }).success, false);
});
