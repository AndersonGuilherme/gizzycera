import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HudColors } from '../../../src/domain/scenario/HudColors.ts';

test('without colors the HUD keeps its parchment look: cream text and a green bar', () => {
  const colors = HudColors.of({ fields: [] });
  assert.equal(colors.text, '#f6e7c8');
  assert.equal(colors.label, '#d8c39b');
  assert.equal(colors.fill, '#8fcf6a');
  assert.equal(colors.fillStart, '#5fae4a');
});
test('`color` paints the text (the bar label a little darker) and `accent` the bar', () => {
  const colors = HudColors.of({ fields: [], color: '#FFFFFF', accent: '#3fa9f5' });
  assert.equal(colors.text, '#ffffff');
  assert.equal(colors.label, '#e0e0e0');
  assert.equal(colors.fill, '#3fa9f5');
  assert.equal(colors.fillStart, '#2f7fb8');
});
test('a HUD color that is not hex is refused', () => {
  assert.throws(() => HudColors.of({ fields: [], color: 'azul' }), /cor "azul" inválida/);
});
