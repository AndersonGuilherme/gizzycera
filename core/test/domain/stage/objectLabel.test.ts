import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BADGE_CARD, badgeLayout, labelLayout } from '../../../src/domain/stage/ObjectLabel.ts';
import { labelSchema, badgeSchema } from '../../../src/infrastructure/schema/labelSchema.ts';

const COVER = { x: 100, y: 50, width: 200, height: 300 };

test('a label sits in the middle band of its object by default, on one line at the largest size that fits', () => {
  const layout = labelLayout({ text: '1' }, COVER, { side: 1 });
  assert.deepEqual(layout.area, { x: 130, y: 155, width: 140, height: 90 });
  assert.deepEqual(layout.lines, ['1']);
  assert.ok(layout.size >= 60);
});

test('a label can name its own area (shares of the object box); a long text wraps to two lines and shrinks', () => {
  const area = { x: 0.1, y: 0.1, width: 0.8, height: 0.2 };
  const layout = labelLayout({ text: 'Safra de mil duzentos e sessenta', area }, COVER, { side: 1 });
  assert.deepEqual(layout.area, { x: 120, y: 80, width: 160, height: 60 });
  assert.ok(layout.lines.length <= 2);
  assert.ok(layout.size * layout.lines.length * 1.15 <= layout.area.height + 1e-9);
});

test('facing left mirrors the area around the ground point, so the text itself never reads backwards', () => {
  const area = { x: 0, y: 0.5, width: 0.25, height: 0.2 };
  const right = labelLayout({ text: '7', area }, COVER, { side: 1 });
  const left = labelLayout({ text: '7', area }, COVER, { side: -1, ground: 200 });
  assert.equal(right.area.x, 100);
  assert.equal(left.area.x, 2 * 200 - (100 + 50));
});

test('a badge is a card on the chest of a standing rig, its text fitted inside', () => {
  const layout = badgeLayout({ text: 'Ottavio · Comissão da Água' });
  assert.deepEqual(layout.card, BADGE_CARD);
  assert.ok(layout.text.lines.length <= 2);
  assert.ok(layout.text.size >= 14);
});

test('labels and badges: short text, an optional colour; nothing else', () => {
  assert.equal(labelSchema.safeParse({ text: '1260', area: { x: 0.2, y: 0.3, width: 0.6, height: 0.3 }, color: '#2a2320', card: true }).success, true);
  assert.equal(labelSchema.safeParse({ text: '' }).success, false);
  assert.equal(labelSchema.safeParse({ text: 'x'.repeat(41) }).success, false);
  assert.equal(labelSchema.safeParse({ text: '1', area: { x: 0.9, y: 0, width: 0.5, height: 0.2 } }).success, false);
  assert.equal(badgeSchema.safeParse({ text: 'Helena · Depósito · Estoque' }).success, true);
  assert.equal(badgeSchema.safeParse({ text: 'Helena', size: 3 }).success, false);
});

test('a badge too long for two lines at 60 % shrinks further rather than drop a word', () => {
  const { text } = badgeLayout({ text: 'Ottavio · Comissão da Água' });
  assert.equal(text.lines.join(' '), 'Ottavio · Comissão da Água');
  assert.ok(text.lines.length <= 2);
});
