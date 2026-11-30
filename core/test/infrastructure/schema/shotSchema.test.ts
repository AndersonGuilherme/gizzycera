import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shotSchema } from '../../../src/infrastructure/schema/shotSchema.ts';
import { lineSchema } from '../../../src/infrastructure/schema/scriptSchema.ts';

test('shotSchema accepts each kind of shot', () => {
  for (const shot of [{ type: 'close', who: 'nina' }, { type: 'two', who: ['nina', 'fofo'] }, { type: 'wide' }, { type: 'insert', who: 'flower' }]) {
    assert.equal(shotSchema.safeParse(shot).success, true, JSON.stringify(shot));
  }
});

test('shotSchema rejects an unknown type, three ids and extra keys', () => {
  for (const shot of [{ type: 'over-shoulder' }, { type: 'close', who: ['a', 'b', 'c'] }, { type: 'wide', extra: 1 }]) {
    assert.equal(shotSchema.safeParse(shot).success, false, JSON.stringify(shot));
  }
});

test('a line and a beat with a shot parse', () => {
  const base = { id: '01', chapter: 1, speaker: 'nina', text: 'Oi [aqui].' };
  assert.equal(lineSchema.safeParse({ ...base, shot: { type: 'close', who: 'nina' } }).success, true);
  assert.equal(lineSchema.safeParse({ ...base, beats: [{ shot: { type: 'wide' } }] }).success, true);
  assert.equal(lineSchema.safeParse({ ...base, beats: [{ shot: { type: 'nope' } }] }).success, false);
});
