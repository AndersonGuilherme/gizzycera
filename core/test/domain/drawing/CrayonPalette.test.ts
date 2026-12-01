import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crayonColor, crayonPalette } from '../../../src/domain/drawing/CrayonPalette.ts';
import { crayonSeed, CRAYON_STRENGTH, INK, PAPER } from '../../../src/domain/drawing/Crayon.ts';
import { BackgroundPalette } from '../../../src/domain/scenario/BackgroundPalette.ts';
import { VECTOR_BACKGROUNDS } from '../../../src/domain/scenario/BackgroundSource.ts';

const channels = (hex: string) => [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16));
const lightness = (hex: string) => channels(hex).reduce((sum, channel) => sum + channel, 0);

test('a crayon colour is a hex colour at least as light as the chalk one', () => {
  for (const hex of ['#1d3557', '#6fa6b4', '#e8735a', '#000000', '#ffffff', '#7aa36a']) {
    const warm = crayonColor(hex);
    assert.match(warm, /^#[0-9a-f]{6}$/, hex);
    assert.ok(lightness(warm) >= lightness(hex) - 3, `${hex} → ${warm}`);
  }
});

test('a neutral grey turns warm (more red than blue), and the same colour always gives the same crayon one', () => {
  const [red, , blue] = channels(crayonColor('#808080'));
  assert.ok(red! > blue!, 'warm');
  assert.equal(crayonColor('#3d8c8a'), crayonColor('#3d8c8a'));
});

test('a value that is not a #rrggbb colour is kept as it is', () => {
  assert.equal(crayonColor('none'), 'none');
  assert.equal(crayonColor('#fff'), '#fff');
});

test('every background has a crayon palette with the same names, all in hex', () => {
  for (const background of VECTOR_BACKGROUNDS) {
    const chalk = BackgroundPalette.defaults(background);
    const crayon = crayonPalette(background, chalk);
    assert.deepEqual(Object.keys(crayon), Object.keys(chalk), background);
    const notHex = Object.entries(crayon).filter(([, hex]) => !/^#[0-9a-f]{6}$/i.test(String(hex)));
    assert.deepEqual(notHex, [], background);
  }
});

test('the village uses the tuned palette of the approved art, and a scene override still wins over it', () => {
  const village = crayonPalette('village', BackgroundPalette.defaults('village'));
  assert.equal(village.skyTop, '#8cc3dc');
  assert.equal(village.roof, '#ef7a5e');
  const overridden = crayonPalette('village', BackgroundPalette.with('village', { roof: '#123456' }), { roof: '#123456' });
  assert.equal(overridden.roof, crayonColor('#123456'));
});

test('the crayon basics: ink, paper, fixed seeds and the three strengths', () => {
  assert.equal(INK, '#4a2a1e');
  assert.equal(PAPER, '#fbf3e6');
  assert.equal(crayonSeed('andy'), crayonSeed('andy'));
  assert.notEqual(crayonSeed('andy'), crayonSeed('stella'));
  assert.ok(crayonSeed('x') >= 1 && crayonSeed('x') < 10000 && Number.isInteger(crayonSeed('x')));
  assert.deepEqual(Object.keys(CRAYON_STRENGTH).sort(), ['background', 'character', 'shadow', 'sky']);
});
