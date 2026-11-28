import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Light } from '../../../src/domain/safety/Light.ts';

test('relative luminance follows WCAG (sRGB): black 0, white 1, pure red about 0.2126', () => {
  assert.equal(Light.of([0, 0, 0]).luminance(), 0);
  assert.ok(Math.abs(Light.of([255, 255, 255]).luminance() - 1) < 1e-9);
  assert.ok(Math.abs(Light.of([255, 0, 0]).luminance() - 0.2126) < 1e-4);
  assert.ok(Math.abs(Light.ofHex('#ff9a3c').luminance() - Light.of([255, 154, 60]).luminance()) < 1e-12);
});

test('a saturated red has R/(R+G+B) of 0.8 or more (WCAG); orange, white and black are not', () => {
  assert.equal(Light.of([255, 0, 0]).isSaturatedRed(), true);
  assert.equal(Light.of([200, 20, 20]).isSaturatedRed(), true);
  assert.equal(Light.ofHex('#ff9a3c').isSaturatedRed(), false);
  assert.equal(Light.of([255, 255, 255]).isSaturatedRed(), false);
  assert.equal(Light.of([0, 0, 0]).isSaturatedRed(), false);
});

test('the chromaticity distance is measured in CIE 1976 u′v′ (black counts as the white point)', () => {
  const red = Light.of([255, 0, 0]);
  assert.ok(red.chromaDistance(Light.of([255, 255, 255])) > 0.2);
  assert.ok(red.chromaDistance(Light.of([128, 0, 0])) < 1e-9, 'a darker red has the same chromaticity');
  assert.ok(Light.of([0, 0, 0]).chromaDistance(Light.of([255, 255, 255])) < 1e-3);
});
