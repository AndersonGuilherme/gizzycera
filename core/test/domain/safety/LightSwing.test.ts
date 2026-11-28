import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EffectLooks, GLOW_COLOR } from '../../../src/domain/scenario/EffectLooks.ts';
import { FIRE_LIGHT_COLOR, FireLayout } from '../../../src/domain/scenario/FireLayout.ts';
import { FLASH_LIMITS } from '../../../src/domain/safety/FlashScan.ts';
import { Light } from '../../../src/domain/safety/Light.ts';
import { SAFE_LUMINANCE_SWING } from '../../../src/domain/safety/LightSwing.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';
import { Frame } from '../../../src/domain/values/Time.ts';

const FRAMES = Array.from({ length: 300 }, (_empty, frame) => Frame.of(frame));
const ASPECT = AspectRatio.of('16:9');
const swing = (opacities: readonly number[]) => Math.max(...opacities) - Math.min(...opacities);

test('the safe swing of a light is half the WCAG general-flash change', () => {
  assert.ok(SAFE_LUMINANCE_SWING <= FLASH_LIMITS.luminanceChange / 2);
});

test('a glow breathes far below a flash, whatever its colour and intensity; a saturated red glow barely moves', () => {
  const cases = [GLOW_COLOR, '#ffffff', '#ff0000', '#3fa9f5'].flatMap((color) => [0.3, 0.6, 1, 2, 3].map((intensity) => ({ color, intensity })));
  for (const { color, intensity } of cases) {
    const opacities = FRAMES.map((frame) => EffectLooks.glow({ type: 'glow', color, intensity }, ASPECT, frame).opacity);
    const light = Light.ofHex(color);
    assert.ok(swing(opacities) * light.luminance() <= SAFE_LUMINANCE_SWING + 1e-9, `${color} at ${intensity}`);
    assert.ok(!light.isSaturatedRed() || swing(opacities) <= SAFE_LUMINANCE_SWING + 1e-9, `${color} at ${intensity} (red)`);
  }
});

test('the light of a fire flickers far below a flash at any intensity (it lights most of the frame when big)', () => {
  for (const intensity of [0.5, 1, 3]) {
    const opacities = FRAMES.map((frame) => FireLayout.for({ type: 'fire', intensity }, ASPECT, frame).light.opacity);
    assert.ok(swing(opacities) * Light.ofHex(FIRE_LIGHT_COLOR).luminance() <= SAFE_LUMINANCE_SWING + 1e-9, `fire at ${intensity}`);
    assert.ok(swing(opacities) > 0, 'the fire still flickers');
  }
});
