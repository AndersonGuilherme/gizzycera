import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { PlacedProp, StageView } from '../../../src/domain/stage/StageView.ts';
import { glowingProps } from '../../../src/presentation/scenes/scenario/stage/glowPass.ts';

const placed = (prop: string, extra: Partial<PlacedProp> = {}): PlacedProp => ({
  id: prop, prop, ground: { x: 500, y: 800 }, height: 200, layer: 'behind', colors: {}, open: 0, lit: 1, moving: false, travelSeconds: 0, ...extra,
});
const view = (darkness: number, props: PlacedProp[]): StageView => ({
  props, extras: [], shifts: [], pointing: [], reaches: [], fronts: [], front: [], responses: [], pops: [], wind: { strength: 0, side: 1 } as unknown as StageView['wind'], blowing: { strength: 0, seconds: 0 }, darkness,
});
const strengths = (glowing: ReturnType<typeof glowingProps>) => glowing.map(({ prop, strength }) => [prop.id, strength]);

test('in the dark, the lit lamp and TV glow over the night, as strong as the room is dark', () => {
  const glowing = glowingProps(view(0.5, [placed('lamp'), placed('tv'), placed('chair'), placed('phone', { lit: 0 })]));
  assert.deepEqual(strengths(glowing), [['lamp', 0.5], ['tv', 0.5]]);
});

test('a prop switching on glows by how lit it is: darkness × its level', () => {
  assert.deepEqual(strengths(glowingProps(view(0.5, [placed('lamp', { lit: 0.5 })]))), [['lamp', 0.25]]);
});

test('a laptop glows by how open it is: closed, its lid hides the screen and nothing glows', () => {
  assert.deepEqual(strengths(glowingProps(view(0.5, [placed('laptop', { open: 0 })]))), []);
  assert.deepEqual(strengths(glowingProps(view(0.5, [placed('laptop', { open: 0.5 })]))), [['laptop', 0.25]]);
});

test('with the room lights on nothing glows over the scene', () => {
  assert.deepEqual(glowingProps(view(0, [placed('lamp'), placed('tv')])), []);
});
