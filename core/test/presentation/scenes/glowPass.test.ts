import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { PlacedProp, StageView } from '../../../src/domain/stage/StageView.ts';
import { glowingProps } from '../../../src/presentation/scenes/scenario/stage/glowPass.ts';

const placed = (prop: string, lit = true): PlacedProp => ({
  id: prop, prop, ground: { x: 500, y: 800 }, height: 200, layer: 'behind', colors: {}, open: 0, lit, moving: false, travelSeconds: 0,
});
const view = (darkness: number, props: PlacedProp[]): StageView => ({
  props, extras: [], shifts: [], pointing: [], wind: { strength: 0, side: 1 } as unknown as StageView['wind'], blowing: { strength: 0, seconds: 0 }, darkness,
});

test('in the dark, the lit lamp and TV glow over the night: only their light parts, as strong as the room is dark', () => {
  const glowing = glowingProps(view(0.6, [placed('lamp'), placed('tv'), placed('chair'), placed('phone', false)]));
  assert.deepEqual(glowing.map(({ prop, parts }) => [prop.id, parts]), [['lamp', ['glow']], ['tv', ['screen']]]);
  assert.ok(glowing.every(({ strength }) => strength === 0.6));
});

test('with the room lights on nothing glows over the scene', () => {
  assert.deepEqual(glowingProps(view(0, [placed('lamp'), placed('tv')])), []);
});
