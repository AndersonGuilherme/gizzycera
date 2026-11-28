import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { PropFacts } from '../../../src/domain/stage/ElementFacts.ts';
import { PropFrame } from '../../../src/domain/stage/PropFrame.ts';

const FACTS: PropFacts = {
  id: 'sample', names: { 'pt-BR': 'caixinha', en: 'little box' }, group: 'toys', tags: { 'pt-BR': ['caixa'], en: ['box'] }, size: 0.2,
  viewBox: { x: 0, y: 0, width: 100, height: 100 }, ground: { x: 50, y: 100 }, anchors: { grip: { x: 50, y: 50 } }, colors: {}, motions: {}, layer: 'front',
};

test('a prop stands on its ground point, scaled to its height', () => {
  const frame = PropFrame.of(FACTS); // viewBox 0 0 100 100, ground (50, 100), anchors.grip (50, 50)
  assert.deepEqual(frame.rectangleFor({ x: 500, y: 800 }, 200), { x: 400, y: 600, width: 200, height: 200 });
  assert.deepEqual(frame.pointFor({ x: 500, y: 800 }, 200, { x: 50, y: 50 }), { x: 500, y: 700 });
  assert.deepEqual(frame.groundFor('grip', { x: 300, y: 300 }, 200), { x: 300, y: 400 });
});

test('a view box that does not start at the origin, wider than tall', () => {
  const frame = PropFrame.of({ ...FACTS, viewBox: { x: -20, y: 10, width: 200, height: 100 }, ground: { x: 80, y: 110 } });
  assert.deepEqual(frame.rectangleFor({ x: 0, y: 0 }, 50), { x: -50, y: -50, width: 100, height: 50 });
});

test('an anchor the prop does not have is a readable error', () => {
  assert.throws(() => PropFrame.of(FACTS).groundFor('string-end', { x: 0, y: 0 }, 100), /"sample" não tem a âncora "string-end"/);
});

test('the cover box is the part that can hide a face: the declared cover on the frame, or the whole view box', () => {
  const covered = PropFrame.of({ ...FACTS, cover: { x: 0, y: 0, width: 100, height: 40 } });
  assert.deepEqual(covered.coverFor({ x: 500, y: 800 }, 200), { x: 400, y: 600, width: 200, height: 80 });
  assert.deepEqual(PropFrame.of(FACTS).coverFor({ x: 500, y: 800 }, 200), { x: 400, y: 600, width: 200, height: 200 });
});

test('the whole item turns around its pivot, or around its ground point when it has none', () => {
  assert.deepEqual(PropFrame.of(FACTS).pivot(), { x: 50, y: 100 });
  assert.deepEqual(PropFrame.of({ ...FACTS, pivot: { x: 50, y: 30 } }).pivot(), { x: 50, y: 30 });
});
