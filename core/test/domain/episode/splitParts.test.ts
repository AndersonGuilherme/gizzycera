import { test } from 'node:test';
import assert from 'node:assert/strict';
import { splitParts, type PartCandidate } from '../../../src/domain/episode/splitParts.ts';
import type { LineRange } from '../../../src/domain/episode/episodeTypes.ts';

// `count` lines of `seconds` each, `l0`, `l1`…; the indexes in `scenes` open a scene.
function lines(count: number, scenes: readonly number[], seconds = 3): PartCandidate[] {
  return Array.from({ length: count }, (_, index) => ({ id: `l${index}`, opensScene: scenes.includes(index), seconds }));
}

const every = (step: number, count: number) => Array.from({ length: Math.ceil(count / step) }, (_, index) => index * step);

function totals(candidates: readonly PartCandidate[], parts: readonly LineRange[]): number[] {
  const at = (id: string) => candidates.findIndex((line) => line.id === id);
  return parts.map((part) => candidates.slice(at(part.from), at(part.to) + 1).reduce((sum, line) => sum + line.seconds, 0));
}

test('40 lines of 3 s with a scene every 5 lines: parts of 60 to 90 s (but the last), each starting on a scene', () => {
  const candidates = lines(40, every(5, 40));
  const parts = splitParts(candidates);
  assert.ok(parts.length >= 2, JSON.stringify(parts));
  totals(candidates, parts).slice(0, -1).forEach((total) => assert.ok(total >= 60 && total <= 90, `${total}`));
  parts.forEach((part) => assert.ok(candidates.find((line) => line.id === part.from)?.opensScene, part.from));
  assert.equal(parts[0]!.from, 'l0');
  assert.equal(parts.at(-1)!.to, 'l39', 'the last part takes the rest');
  parts.slice(1).forEach((part, index) => assert.equal(Number(part.from.slice(1)), Number(parts[index]!.to.slice(1)) + 1, 'no gap, no overlap'));
});

test('no scene opening between 60 and 90 s: the part runs to the first scene after 90 s (the check then warns)', () => {
  const candidates = lines(45, [0, 10, 35]);
  const parts = splitParts(candidates);
  assert.deepEqual(parts[0], { from: 'l0', to: 'l34' });
  assert.ok(totals(candidates, parts)[0]! > 90);
});

test('a rest under 30 s joins the previous part', () => {
  const candidates = lines(32, [0, 25]);
  assert.deepEqual(splitParts(candidates), [{ from: 'l0', to: 'l31' }]);
});

test('a rest of 30 s or more is a part of its own', () => {
  const candidates = lines(35, [0, 25]);
  assert.deepEqual(splitParts(candidates), [{ from: 'l0', to: 'l24' }, { from: 'l25', to: 'l34' }]);
});

test('the lines before the first scene opening stay outside the parts', () => {
  assert.deepEqual(splitParts(lines(12, [3])), [{ from: 'l3', to: 'l11' }]);
  assert.deepEqual(splitParts(lines(5, [])), [], 'no scene opening: no part');
});

test('the target can be changed (the 15 s rest still joins the previous part)', () => {
  assert.deepEqual(splitParts(lines(20, every(5, 20)), { min: 15, max: 15 }), [{ from: 'l0', to: 'l4' }, { from: 'l5', to: 'l9' }, { from: 'l10', to: 'l19' }]);
});
