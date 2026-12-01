import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SKIN_TONES, SkinTone } from '../../../src/domain/character/SkinTone.ts';
import { CROWD_HAIR_SHAPES, crowdColors } from '../../../src/presentation/scenes/scenario/crowd/crowdLook.ts';

const VARIANTS = Array.from({ length: 50 }, (_empty, index) => (index + 0.5) / 50);

test('the same variant always gives the same look', () => {
  assert.deepEqual(crowdColors(0.37), crowdColors(0.37));
});

test('fifty variants spread over at least 6 shirts, 4 skin tones and every hair shape', () => {
  const looks = VARIANTS.map(crowdColors);
  const count = (field: 'shirt' | 'skin' | 'hair' | 'hairShape') => new Set(looks.map((look) => look[field])).size;
  assert.ok(count('shirt') >= 6, `${count('shirt')} shirts`);
  assert.ok(count('skin') >= 4, `${count('skin')} skins`);
  assert.equal(count('hairShape'), CROWD_HAIR_SHAPES);
  assert.ok(count('hair') >= 4, `${count('hair')} hair colours`);
});

test('extras have human skin tones only (the fantasy skins are for the cast)', () => {
  const humans = new Set(SKIN_TONES.map((tone) => SkinTone.colors(tone).base));
  assert.ok(VARIANTS.map(crowdColors).every((look) => humans.has(look.skin)));
});

test('the colours are hex colours, and the outline and shade come with the skin', () => {
  const colours = VARIANTS.map(crowdColors).flatMap((look) => [look.shirt, look.skin, look.hair, look.pants, look.skinShade, look.line]);
  for (const colour of colours) assert.match(colour, /^#[0-9a-f]{6}$/i);
});
