import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HeadReach, type HeadLook } from '../../../src/domain/character/HeadReach.ts';
import { HeadProfile } from '../../../src/domain/character/HeadProfile.ts';
import { Species } from '../../../src/domain/character/species/Species.ts';

const bald: HeadLook = { species: 'human', headwear: 'none', hair: 'bald', headShape: 'round' };

test('a bald human head reaches its own top', () => {
  assert.ok(Math.abs(HeadReach.above(bald) + HeadProfile.of('round').top()) < 2);
});
test('tall hats, antennae and the ghost wisp reach higher than a bare head', () => {
  const bare = HeadReach.above(bald);
  for (const look of [{ headwear: 'witch-hat' }, { headwear: 'knight-helmet' }, { headwear: 'top-hat' }, { species: 'robot' }, { species: 'alien' }, { species: 'ghost' }] as const) {
    assert.ok(HeadReach.above({ ...bald, ...look }) > bare + 10, JSON.stringify(look));
  }
  assert.ok(HeadReach.above({ ...bald, headwear: 'witch-hat' }) > HeadReach.above({ ...bald, headwear: 'cap' }));
});
test('a floating creature rises by its hover plus its bob; the others stay on the ground', () => {
  assert.equal(Species.highestFloat('ghost'), 46 + 7);
  assert.equal(Species.highestFloat('human'), 0);
  for (let second = 0; second < 3; second += 0.1) assert.ok(-Species.lift('ghost', second).y <= Species.highestFloat('ghost') + 1e-9);
});

// W2: what keeps off another face must count the whole veil (the head box is the `front` extent).
test('the veil counts in the head box: the sides and the neck it covers, and its drape behind the shoulders in the full box', () => {
  for (const headShape of ['round', 'oval', 'soft-square', 'bean'] as const) {
    const [bare, veiled] = [HeadReach.extent({ ...bald, headShape }, 'front'), HeadReach.extent({ ...bald, headShape, headwear: 'veil', hair: 'bun' }, 'front')];
    assert.ok(veiled.left >= bare.left + 12 && veiled.right >= bare.right + 12, `${headShape}: the sides`);
    assert.ok(veiled.bottom >= bare.bottom + 12, `${headShape}: under the chin`);
    assert.ok(veiled.top >= bare.top + 12, `${headShape}: over the head`);
    assert.ok(HeadReach.extent({ ...bald, headShape, headwear: 'veil' }, 'all').bottom > 180, `${headShape}: the drape`);
  }
});
test('the tonsure reaches less high than a full head of short hair', () => {
  assert.ok(HeadReach.above({ ...bald, hair: 'tonsure' }) < HeadReach.above({ ...bald, hair: 'short' }));
});
