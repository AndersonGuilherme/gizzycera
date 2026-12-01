import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lineSchema } from '../../../src/infrastructure/schema/scriptSchema.ts';

const LINE = { id: 'p9-04', chapter: 1, speaker: 'narrator', text: 'A [parede] rachou.' };
const crack = { paper: 'parchment', drawings: [{ id: 'wall-crack', motion: 'sway' }], label: { text: 'Depois', corner: 'top-left' } };

test('a line takes an insert, and a beat may set another or take it away with null', () => {
  assert.ok(lineSchema.safeParse({ ...LINE, insert: crack }).success);
  const beats = lineSchema.safeParse({ ...LINE, insert: crack, beats: [{ insert: null }] });
  assert.ok(beats.success, JSON.stringify(beats.error?.issues));
  assert.ok(lineSchema.safeParse({ ...LINE, beats: [{ insert: { paper: 'board' } }] }).success);
});

test('a line cannot clear an insert with null (only a beat does)', () => {
  assert.equal(lineSchema.safeParse({ ...LINE, insert: null }).success, false);
});

test('more than four drawings fails the schema, with the limit in the message', () => {
  const drawings = Array.from({ length: 5 }, () => ({ id: 'florin' }));
  const result = lineSchema.safeParse({ ...LINE, insert: { paper: 'table', drawings } });
  assert.equal(result.success, false);
  assert.ok(result.error?.issues.some(({ message }) => /no máximo 4 desenhos/.test(message)), JSON.stringify(result.error?.issues));
});

test('an unknown paper, a label over 40 characters, a place outside 0–1 or an unknown field fail', () => {
  const bad = [
    { paper: 'napkin' },
    { paper: 'paper', label: { text: 'x'.repeat(41) } },
    { paper: 'paper', drawings: [{ id: 'florin', x: 1.2 }] },
    { paper: 'paper', drawings: [{ id: 'florin', motion: 'open' }] },
    { paper: 'paper', glow: true },
  ];
  bad.forEach((insert) => assert.equal(lineSchema.safeParse({ ...LINE, insert }).success, false, JSON.stringify(insert)));
});
