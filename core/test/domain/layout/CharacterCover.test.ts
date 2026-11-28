import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Box } from '../../../src/domain/layout/Box.ts';
import { Boxes } from '../../../src/domain/layout/Boxes.ts';
import { coveredFigures } from '../../../src/domain/layout/CharacterCover.ts';

const ana = { id: 'ana', head: Box.of('cabeça de ana', { x: 100, y: 100, width: 100, height: 100 }), body: Box.of('personagem ana', { x: 80, y: 100, width: 140, height: 400 }) };

test('a text over the head covers it; the caption over the rest of the body covers the legs; other texts may cross a body', () => {
  const texts = Boxes.of([
    Box.of('destaque', { x: 0, y: 150, width: 300, height: 20 }),
    Box.of('legenda', { x: 0, y: 400, width: 300, height: 50 }),
    Box.of('HUD (campos)', { x: 0, y: 300, width: 300, height: 20 }),
  ]);
  assert.deepEqual(coveredFigures(texts, [ana]), ['destaque cobre a cabeça de ana', 'legenda cobre o corpo de ana (as pernas)']);
});
test('a caption over the face is named once, as covering the head', () => {
  const texts = Boxes.of([Box.of('legenda', { x: 0, y: 180, width: 300, height: 100 })]);
  assert.deepEqual(coveredFigures(texts, [ana]), ['legenda cobre a cabeça de ana']);
});
test('texts clear of every character cover nothing', () => {
  assert.deepEqual(coveredFigures(Boxes.of([Box.of('legenda', { x: 0, y: 600, width: 300, height: 50 })]), [ana]), []);
});
test('a figure with no legs (it hovers: a butterfly, a fish) has the caption named over its body, not its legs', () => {
  const texts = Boxes.of([Box.of('legenda', { x: 0, y: 400, width: 300, height: 50 })]);
  assert.deepEqual(coveredFigures(texts, [{ ...ana, hovering: true }]), ['legenda cobre o corpo de ana']);
});
