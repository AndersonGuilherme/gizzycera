import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Placement } from '../../../src/domain/scenario/Placement.ts';
import { Stance } from '../../../src/domain/scenario/Stance.ts';
import { BigTextLayout } from '../../../src/domain/scenario/BigTextLayout.ts';
import { Box } from '../../../src/domain/layout/Box.ts';
import { SafeArea } from '../../../src/domain/layout/SafeArea.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';
import type { CharacterInScene } from '../../../src/domain/script/Scene.ts';

const VERTICAL = AspectRatio.of('9:16');
const HORIZONTAL = AspectRatio.of('16:9');
// The Gizzy frame: feet at y = 590 inside a 520 × 630 view box.
const GIZZY = Stance.of({ viewBox: { x: -60, y: -30, width: 520, height: 630 }, feet: { x: 200, y: 590 } });
const LIA_STYLE = Stance.of({ viewBox: { x: -60, y: -30, width: 520, height: 630 }, feet: { x: 200, y: 570 } });

const at = (character: string, position: CharacterInScene['position'], extra: Partial<CharacterInScene> = {}): CharacterInScene => ({
  character,
  position,
  ...extra,
});

test('in 9:16 two characters fit in the safe area', () => {
  const spots = Placement.for([at('ana', 'left'), at('bia', 'right')], VERTICAL);
  const safeArea = SafeArea.for(VERTICAL);
  assert.equal(spots.length, 2);
  for (const spot of spots) assert.ok(GIZZY.boxFor(spot).isInside(safeArea), `${spot.character} sai da área segura`);
});

test('in 16:9 three characters fit in the safe area, side by side and the same size', () => {
  const spots = Placement.for([at('ana', 'left'), at('bia', 'center'), at('caio', 'right')], HORIZONTAL);
  const safeArea = SafeArea.for(HORIZONTAL);
  for (const spot of spots) assert.ok(GIZZY.boxFor(spot).isInside(safeArea), `${spot.character} sai da área segura`);
  assert.deepEqual(new Set(spots.map((spot) => spot.height)).size, 1);
  assert.deepEqual(new Set(spots.map((spot) => spot.y)).size, 1);
  assert.ok(spots[0]!.x < spots[1]!.x && spots[1]!.x < spots[2]!.x);
});

test('three characters in 9:16 are a readable layout error', () => {
  const three = [at('ana', 'left'), at('bia', 'center'), at('caio', 'right')];
  assert.throws(() => Placement.for(three, VERTICAL), /no máximo 2 personagens em 9:16/);
});

test('four characters in 16:9 are a readable layout error', () => {
  const four = [at('ana', 'left'), at('bia', 'center'), at('caio', 'right'), at('davi', { x: 0.5, y: 0.9 })];
  assert.throws(() => Placement.for(four, HORIZONTAL), /no máximo 3 personagens em 16:9/);
});

test('in 9:16 the second character is smaller and behind, and is drawn first', () => {
  const spots = Placement.for([at('ana', 'left'), at('bia', 'right')], VERTICAL);
  const [back, front] = spots;
  assert.equal(back!.character, 'bia');
  assert.equal(front!.character, 'ana');
  assert.ok(back!.height < front!.height);
  assert.ok(back!.y < front!.y, 'quem está atrás pisa mais acima');
});

test('the feet of every rig rest on the same ground line', () => {
  const [spot] = Placement.for([at('ana', 'center')], HORIZONTAL);
  const gizzy = GIZZY.rectangleFor(spot!);
  const liaStyle = LIA_STYLE.rectangleFor(spot!);
  const feetOf = (rectangle: typeof gizzy, feetY: number) => rectangle.y + ((feetY + 30) / 630) * rectangle.height;
  assert.ok(Math.abs(feetOf(gizzy, 590) - spot!.y) < 1e-9);
  assert.ok(Math.abs(feetOf(liaStyle, 570) - spot!.y) < 1e-9);
  assert.ok(Math.abs(gizzy.x + ((200 + 60) / 520) * gizzy.width - spot!.x) < 1e-9, 'o centro dos pés fica no x do lugar');
});

test('without a direction, a character faces the center of the frame; with one, it faces where it is told', () => {
  const [left, right] = Placement.for([at('ana', 'left'), at('bia', 'right')], HORIZONTAL);
  assert.equal(left!.side, 1);
  assert.equal(right!.side, -1);
  const [turned] = Placement.for([at('ana', 'left', { direction: 'left' })], HORIZONTAL);
  assert.equal(turned!.side, -1);
});

test('a point position places the feet at that fraction of the frame, and the scale grows the character', () => {
  const [plain] = Placement.for([at('ana', { x: 0.4, y: 0.8 })], HORIZONTAL);
  const [scaled] = Placement.for([at('ana', { x: 0.4, y: 0.8 }, { scale: 1.2 })], HORIZONTAL);
  assert.equal(plain!.x, 0.4 * 1920);
  assert.equal(plain!.y, 0.8 * 1080);
  assert.ok(Math.abs(scaled!.height - plain!.height * 1.2) < 1e-9);
});

test('the ground line is the same one the backgrounds draw their floor on', () => {
  const [spot] = Placement.for([at('ana', 'center')], VERTICAL);
  assert.equal(spot!.y, Placement.groundOf(VERTICAL));
});

test('the solo height is the spot height of one character alone', () => {
  const [spot] = Placement.for([{ character: 'robot', position: 'center' }], AspectRatio.of('16:9'));
  assert.equal(Placement.soloHeightOf(AspectRatio.of('16:9')), spot!.height);
  assert.equal(Placement.soloHeightOf(AspectRatio.of('9:16')), 0.37 * 1920);
});

const PAIR = [at('nina', 'left'), at('fofo', 'right')];
const TOGETHER = [['nina', 'fofo']] as const;

test('in 9:16 an interacting pair stands side by side on the ground row, at 0.3 and 0.7 of the width', () => {
  const spots = Placement.for(PAIR, VERTICAL, TOGETHER);
  const byName = new Map(spots.map((spot) => [spot.character, spot]));
  assert.equal(byName.get('nina')!.x, 324);
  assert.equal(byName.get('fofo')!.x, 756);
  assert.deepEqual(new Set(spots.map((spot) => spot.y)), new Set([Placement.groundOf(VERTICAL)]));
  assert.deepEqual(new Set(spots.map((spot) => spot.height)), new Set([0.3 * 1920]));
  assert.equal(byName.get('nina')!.side, 1);
  assert.equal(byName.get('fofo')!.side, -1);
});

test('in 9:16 the pair keeps each scale, and the order of the pair does not matter', () => {
  const scaled = [at('nina', 'left', { scale: 0.9 }), at('fofo', 'right')];
  const spots = Placement.for(scaled, VERTICAL, [['fofo', 'nina']]);
  const nina = spots.find((spot) => spot.character === 'nina')!;
  assert.ok(Math.abs(nina.height - 0.3 * 1920 * 0.9) < 1e-9);
  assert.equal(nina.x, 324);
});

test('in 9:16 the heads of the pair clear each other and the big text', () => {
  const spots = Placement.for(PAIR, VERTICAL, TOGETHER);
  const heads = spots.map((spot) => Stance.standard().headBoxFor(spot));
  assert.equal(heads[0]!.overlaps(heads[1]!), false, 'as cabeças se sobrepõem');
  const scene = { type: 'scenario' as const, background: {}, characters: PAIR, together: TOGETHER, highlight: { text: 'UM ABRAÇO BEM APERTADO' } };
  const text = Box.of('destaque', BigTextLayout.inScene(scene, VERTICAL).rectangle);
  assert.equal(text.y, 250, 'o destaque fica no alto');
  for (const head of heads) assert.equal(head.overlaps(text), false, `${head.label} sob o destaque`);
});

test('in 9:16 a pair not both on stage, or no pair, leaves the placement as it was', () => {
  const today = Placement.for(PAIR, VERTICAL);
  assert.deepEqual(Placement.for(PAIR, VERTICAL, []), today);
  assert.deepEqual(Placement.for(PAIR, VERTICAL, [['nina', 'cat']]), today);
});

test('16:9 ignores the interacting pair', () => {
  assert.deepEqual(Placement.for(PAIR, HORIZONTAL, TOGETHER), Placement.for(PAIR, HORIZONTAL));
});

test('in 9:16 a pair member on a point (where a walk left it) stands there, at the pair size', () => {
  const spots = Placement.for([at('nina', { x: 0.45, y: 0.685 }), at('fofo', 'right')], VERTICAL, TOGETHER);
  const nina = spots.find((spot) => spot.character === 'nina')!;
  assert.equal(nina.x, 0.45 * 1080);
  assert.equal(nina.y, 0.685 * 1920);
  assert.equal(nina.height, 0.3 * 1920);
  assert.equal(spots.find((spot) => spot.character === 'fofo')!.x, 756);
});
