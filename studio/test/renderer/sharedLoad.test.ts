import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sharedLoad } from '../../src/renderer/editor/sharedLoad.ts';

test('a load is shared once it succeeds; a failure is not kept, so the next preview reads again', async () => {
  const answers = [() => Promise.reject(new Error('busy')), () => Promise.resolve(['nina'])];
  let calls = 0;
  const load = sharedLoad(() => answers[calls++]!(), [] as string[]);
  assert.deepEqual(await load(), []);
  assert.deepEqual(await load(), ['nina']);
  assert.deepEqual(await load(), ['nina']);
  assert.equal(calls, 2);
});

test('callers waiting on the same read share it', async () => {
  let calls = 0;
  const load = sharedLoad(async () => [++calls], [] as number[]);
  assert.deepEqual(await Promise.all([load(), load()]), [[1], [1]]);
});
