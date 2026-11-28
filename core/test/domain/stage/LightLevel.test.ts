import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LightLevel } from '../../../src/domain/stage/LightLevel.ts';

test('lights off darken the scene by 0.55 over 0.8 s, in one steady change', () => {
  assert.equal(LightLevel.darknessOf('off'), 0.55);
  assert.equal(LightLevel.darknessOf('dim'), 0.3);
  assert.equal(LightLevel.darknessOf('on'), 0);
  assert.equal(LightLevel.darknessAt({ from: 'on', to: 'off', since: 0 }), 0);
  assert.ok(Math.abs(LightLevel.darknessAt({ from: 'on', to: 'off', since: 0.4 }) - 0.275) < 1e-9);
  assert.equal(LightLevel.darknessAt({ from: 'on', to: 'off', since: 2 }), 0.55);
  const ramp = Array.from({ length: 25 }, (_v, i) => LightLevel.darknessAt({ from: 'off', to: 'on', since: i / 30 }));
  assert.ok(ramp.every((value, i) => i === 0 || value <= ramp[i - 1]!), 'never reverses inside one change');
});
