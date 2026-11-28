import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EFFECT_LAYERS, SCENARIO_LAYERS } from '../../../src/domain/scenario/EffectLayers.ts';
import { EFFECT_TYPES } from '../../../src/domain/script/SceneElements.ts';

const drawnAt = (layer: (typeof SCENARIO_LAYERS)[number]) => SCENARIO_LAYERS.indexOf(layer);

test('the glow is drawn behind the characters, so it lights the scene without washing out their faces', () => {
  assert.equal(EFFECT_LAYERS.glow, 'behindCharacters');
  assert.ok(drawnAt('behindCharacters') < drawnAt('characters'));
});
test('a fire stays in front of the characters and the screen effects over everything but the texts', () => {
  assert.equal(EFFECT_LAYERS.fire, 'world');
  assert.ok(drawnAt('world') > drawnAt('characters'));
  assert.ok(drawnAt('screen') > drawnAt('world'));
  assert.equal(SCENARIO_LAYERS.at(-1), 'texts');
});
test('every effect type has a layer drawn in the scene', () => {
  EFFECT_TYPES.forEach((type) => assert.ok(SCENARIO_LAYERS.includes(EFFECT_LAYERS[type]), type));
});
