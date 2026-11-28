import { test } from 'node:test';
import assert from 'node:assert/strict';
import { closeMatches } from '../../../src/domain/stage/closeMatches.ts';

// F1: similarity('bal', 'balloon') is 0.43, under the 0.5 threshold.
test('close ids come best first, at most three', () => {
  assert.deepEqual(closeMatches('bal', ['ball', 'balloon', 'book', 'lamp']), ['ball']);
  assert.deepEqual(closeMatches('zzz', ['ball']), []);
});

test('the closest come first and only three are kept', () => {
  assert.deepEqual(closeMatches('cart', ['car', 'card', 'cart', 'carts', 'cat']), ['cart', 'carts', 'car']);
});
