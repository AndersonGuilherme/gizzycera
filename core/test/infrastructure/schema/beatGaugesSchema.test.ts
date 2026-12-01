import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lineSchema } from '../../../src/infrastructure/schema/scriptSchema.ts';

const LINE = { id: '01', chapter: 1, speaker: 'nina', text: '[Oi].' };
const beat = (changes: object) => lineSchema.safeParse({ ...LINE, beats: [changes] });

test('a beat may set gauges, with the values a line takes (a count from 0, or null to hide)', () => {
  assert.equal(beat({ gauges: { pipas: 3 } }).success, true);
  assert.equal(beat({ gauges: { pipas: null } }).success, true);
});

test('a beat gauge below 0 or not a number is rejected', () => {
  assert.equal(beat({ gauges: { pipas: -1 } }).success, false);
  assert.equal(beat({ gauges: { pipas: 'três' } }).success, false);
  assert.equal(beat({ gauges: 3 }).success, false);
});

test('a beat without gauges reads as before: no key comes out', () => {
  const parsed = lineSchema.parse({ ...LINE, beats: [{ sfx: 'pop' }] });
  assert.deepEqual(parsed.beats, [{ sfx: 'pop' }]);
});
