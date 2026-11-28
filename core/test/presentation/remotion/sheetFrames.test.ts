import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sheetFrameOf } from '../../../src/presentation/remotion/sheetFrames.ts';
import { rigRegistry } from '../../../src/presentation/rigs/rigRegistry.ts';
import { BUNNY } from '../../../src/presentation/rigs/quadruped/designs/bunny.ts';

test('the face cards of a long-eared animal look at its face, not at the middle of its ears', () => {
  const frame = sheetFrameOf(rigRegistry.get('quadruped'), { animal: 'bunny' });
  const { face } = BUNNY;
  assert.ok(Math.abs(frame.face.y - face.y) < 5, `face card centre ${frame.face.y}, face ${face.y}`);
  assert.ok(frame.mouth.y > face.y && frame.mouth.y < BUNNY.headBox.y + BUNNY.headBox.height, `mouth card centre ${frame.mouth.y}`);
});

test('the people keep their framing', () => {
  assert.deepEqual(sheetFrameOf(rigRegistry.get('gizzy'), {}).face, { x: 200, y: 165 });
});
