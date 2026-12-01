import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CROWD_LOOKS } from '../../../src/domain/crowd/CrowdPresets.ts';
import { crowdSchema } from '../../../src/infrastructure/schema/crowdSchema.ts';
import { crowdColors } from '../../../src/presentation/scenes/scenario/crowd/crowdLook.ts';
import { CROWD_PERIOD_SHAPES, crowdLookColors } from '../../../src/presentation/scenes/scenario/crowd/crowdPeriodLook.ts';

const VARIANTS = Array.from({ length: 60 }, (_empty, index) => (index + 0.5) / 60);
const hue = (hex: string): Readonly<{ r: number; g: number; b: number }> => ({ r: parseInt(hex.slice(1, 3), 16), g: parseInt(hex.slice(3, 5), 16), b: parseInt(hex.slice(5, 7), 16) });

test('the looks are modern, medieval and friars; a crowd and a beat may name one', () => {
  assert.deepEqual([...CROWD_LOOKS], ['modern', 'medieval', 'friars']);
  assert.ok(crowdSchema.safeParse({ preset: 'street', look: 'medieval' }).success);
  assert.ok(crowdSchema.partial().safeParse({ look: 'friars' }).success);
  assert.ok(!crowdSchema.safeParse({ preset: 'street', look: 'roman' }).success);
});

test('no look and modern are the extras of before', () => {
  for (const variant of VARIANTS) {
    assert.deepEqual(crowdLookColors(undefined, variant), crowdColors(variant));
    assert.deepEqual(crowdLookColors('modern', variant), crowdColors(variant));
  }
});

test('medieval: knee tunics over hose in an earth palette, hoods and veils among the hair shapes', () => {
  const looks = VARIANTS.map((variant) => crowdLookColors('medieval', variant));
  const unveiled = looks.filter((look) => look.hairShape !== CROWD_PERIOD_SHAPES.veil);
  assert.ok(unveiled.length > 0 && unveiled.every((look) => look.dress?.tunic === 'knee' && look.dress.cape === undefined));
  const shapes = new Set(looks.map((look) => look.hairShape));
  assert.ok(shapes.has(CROWD_PERIOD_SHAPES.hood) && shapes.has(CROWD_PERIOD_SHAPES.veil), [...shapes].join());
  assert.ok(looks.filter((look) => look.hairShape === CROWD_PERIOD_SHAPES.hood || look.hairShape === CROWD_PERIOD_SHAPES.veil).every((look) => look.cover !== undefined));
  assert.ok(new Set(looks.map((look) => look.shirt)).size >= 5, 'several tunics');
  // Earth tones: no saturated blue or green, red at least as strong as blue in every tunic and hose.
  for (const colour of looks.flatMap((look) => [look.shirt, look.pants])) {
    const { r, g, b } = hue(colour);
    assert.ok(r >= b - 30 && Math.max(r, g, b) - Math.min(r, g, b) < 110, colour);
  }
});

test('friars: a white tunic to the ankles, a black cape and a tonsure, every one of them', () => {
  for (const look of VARIANTS.map((variant) => crowdLookColors('friars', variant))) {
    assert.equal(look.dress?.tunic, 'ankle');
    const tunic = hue(look.shirt);
    const cape = hue(look.dress!.cape!);
    assert.ok(Math.min(tunic.r, tunic.g, tunic.b) > 200, look.shirt);
    assert.ok(Math.max(cape.r, cape.g, cape.b) < 60, look.dress!.cape);
    assert.equal(look.hairShape, CROWD_PERIOD_SHAPES.tonsure);
    assert.equal(look.sleeve, look.dress!.cape);
  }
});

test('a look is the same for the same variant', () => {
  assert.deepEqual(crowdLookColors('medieval', 0.41), crowdLookColors('medieval', 0.41));
});

test('medieval: a veil goes with a gown to the ankles, never a knee tunic over hose', () => {
  const veiled = VARIANTS.map((variant) => crowdLookColors('medieval', variant)).filter((look) => look.hairShape === CROWD_PERIOD_SHAPES.veil);
  assert.ok(veiled.length > 0);
  assert.ok(veiled.every((look) => look.dress?.tunic === 'ankle' && look.dress.cape === undefined), JSON.stringify(veiled.map((look) => look.dress)));
});
