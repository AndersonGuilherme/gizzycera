import { test } from 'node:test';
import assert from 'node:assert/strict';
import { samplesOf } from '../../../src/domain/shot/shotSamples.ts';

const span = { from: 100, to: 400 };

test('a shot other than an insert is framed on its first frame, every multiple of 6 inside it, and its last', () => {
  assert.deepEqual(samplesOf({ type: 'close', who: ['a'] }, { from: 100, to: 120 }, []), [100, 102, 108, 114, 119]);
  assert.deepEqual(samplesOf({ type: 'close', who: ['a'] }, { from: 96, to: 103 }, []), [96, 102]);
  assert.equal(samplesOf({ type: 'two', who: ['a', 'b'] }, span, []).length, 52);
});

test('an insert is framed on one moment: where its element lands at the end of its move in the shot', () => {
  const moves = [{ who: 'kite', start: 0, frames: 20 }, { who: 'flower', start: 90, frames: 30 }, { who: 'flower', start: 300, frames: 20 }];
  assert.deepEqual(samplesOf({ type: 'insert', who: ['flower'] }, span, moves), [120]);
});

test('an insert whose element moves past the shot end is framed on its last frame; one without a move, on its first', () => {
  assert.deepEqual(samplesOf({ type: 'insert', who: ['flower'] }, span, [{ who: 'flower', start: 380, frames: 60 }]), [399]);
  assert.deepEqual(samplesOf({ type: 'insert', who: ['flower'] }, span, [{ who: 'flower', start: 0, frames: 60 }]), [100]);
});
