import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WIND_LIMITS } from '../../../src/domain/safety/ElementMotion.ts';
import { WindSway } from '../../../src/domain/stage/WindSway.ts';

const samples = (sway: WindSway) => Array.from({ length: 301 }, (_v, i) => sway.angleAt(i / 30, 0));

test('wind sways at most 12° and gentle motion halves it', () => {
  assert.ok(Math.max(...samples(WindSway.of({ strength: 1, side: 1 }, 'standard'))) <= 12 + 1e-9);
  assert.ok(Math.max(...samples(WindSway.of({ strength: 1, side: 1 }, 'standard'))) > 11.9);
  assert.ok(Math.max(...samples(WindSway.of({ strength: 1, side: 1 }, 'gentle'))) <= 6 + 1e-9);
  assert.ok(Math.max(...samples(WindSway.of({ strength: 1, side: -1 }, 'standard'))) < 0);
});

test('wind sway repeats every 2 s (0.5 Hz, under the 1 Hz cap)', () => {
  const sway = WindSway.of({ strength: 0.7, side: 1 }, 'standard');
  assert.ok(Math.abs(sway.angleAt(0.3, 1) - sway.angleAt(2.3, 1)) < 1e-9);
  assert.ok(WIND_LIMITS.swayHertz <= WIND_LIMITS.hertz);
});

test('wind ramps in and out over 1.5 s', () => {
  assert.equal(WindSway.rampedStrength(0, 1, 0), 0);
  assert.ok(Math.abs(WindSway.rampedStrength(0, 1, 0.75) - 0.5) < 1e-9);
  assert.equal(WindSway.rampedStrength(0, 1, 1.5), 1);
  assert.equal(WindSway.rampedStrength(1, 0, 3), 0);
});

test('a wind strength outside 0..1 is clamped, so the sway never passes 12°', () => {
  assert.ok(Math.max(...samples(WindSway.of({ strength: 3, side: 1 }, 'standard'))) <= 12 + 1e-9);
  assert.ok(Math.min(...samples(WindSway.of({ strength: -2, side: 1 }, 'standard'))) >= 0);
});

test('the wind blown so far is the strength summed over time, through the ramp', () => {
  assert.equal(WindSway.blownSeconds(0, 1, 0), 0);
  assert.ok(Math.abs(WindSway.blownSeconds(0, 1, 1.5) - 0.75) < 1e-9);
  assert.ok(Math.abs(WindSway.blownSeconds(0, 1, 11.5) - 10.75) < 1e-9);
  assert.ok(Math.abs(WindSway.blownSeconds(1, 0, 10) - 0.75) < 1e-9);
  assert.ok(Math.abs(WindSway.blownSeconds(0.5, 0.5, 4) - 2) < 1e-9);
  const numeric = Array.from({ length: 30000 }, (_v, i) => WindSway.rampedStrength(0, 1, (i + 0.5) / 30000)).reduce((sum, value) => sum + value, 0) / 30000;
  assert.ok(Math.abs(WindSway.blownSeconds(0, 1, 1) - numeric) < 1e-6);
});
