import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Framing } from '../../../src/domain/camera/Framing.ts';
import { Box } from '../../../src/domain/layout/Box.ts';
import type { ShotLens } from '../../../src/domain/shot/insertShots.ts';
import type { ShotFit } from '../../../src/domain/shot/ShotFraming.ts';
import type { PlannedShot } from '../../../src/domain/shot/ShotInput.ts';
import type { ShotGeometry } from '../../../src/domain/shot/shotRegions.ts';
import type { ShotType } from '../../../src/domain/shot/ShotType.ts';
import { widened } from '../../../src/domain/shot/widenShots.ts';

const FELL: ShotFit = { framing: Framing.neutral(), fell: true };
const KEPT: ShotFit = { framing: Framing.of({ zoom: 1.6, x: 0, y: 0, rotation: 0 }), fell: false };
const figure = (id: string, x: number) => ({ id, head: Box.of(id, { x, y: 200, width: 100, height: 100 }), body: Box.of(id, { x, y: 300, width: 100, height: 300 }) });
// a in the middle, b just right of it, c far left.
const ALONG: ShotGeometry = { figures: [figure('c', 100), figure('a', 900), figure('b', 1100)], elements: [] };

const lensFraming = (framed: readonly ShotType[]): ShotLens => ({
  along: () => ALONG, seen: () => ALONG, height: 1080,
  fit: ({ shot }) => (shot.type === 'wide' || framed.includes(shot.type) ? KEPT : FELL),
});
const shotOf = (type: ShotType, who: string[]): PlannedShot => ({ from: 30, sceneKey: 0, type, who, named: false });
const widen = (framed: readonly ShotType[], shot: PlannedShot) => {
  const lens = lensFraming(framed);
  const { shot: wider } = widened(lens, { shot, to: 90, fit: lens.fit({ shot, to: 90 }) });
  return [wider.type, wider.who];
};

test('a shot that frames stays as it is', () => assert.deepEqual(widen(['close'], shotOf('close', ['a'])), ['close', ['a']]));

test('a close that frames at no zoom opens to a medium on its subject, then a two with the nearest cast member, then the wide', () => {
  assert.deepEqual(widen(['medium'], shotOf('close', ['a'])), ['medium', ['a']]);
  assert.deepEqual(widen(['two'], shotOf('reaction', ['a'])), ['two', ['a', 'b']]);
  assert.deepEqual(widen([], shotOf('close', ['a'])), ['wide', []]);
});

test('an insert or a two that frames at no zoom is the wide', () => {
  assert.deepEqual(widen(['medium', 'close'], shotOf('insert', ['kite'])), ['wide', []]);
  assert.deepEqual(widen(['medium', 'close'], shotOf('two', ['a', 'b'])), ['wide', []]);
});
