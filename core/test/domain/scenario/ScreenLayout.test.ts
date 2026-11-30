import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Box } from '../../../src/domain/layout/Box.ts';
import { SafeArea } from '../../../src/domain/layout/SafeArea.ts';
import { HudLayout, TALLEST_HUD } from '../../../src/domain/scenario/HudLayout.ts';
import { ScreenLayout } from '../../../src/domain/scenario/ScreenLayout.ts';
import { SCREEN_KINDS, type StoryScreen } from '../../../src/domain/script/StoryScreens.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';
import { screenSchema } from '../../../src/infrastructure/schema/screenSchema.ts';

const SIXTY = 'Eu juro que vi o Fofo correndo atras da pipa no parque agora.'.slice(0, 60);
const SCREENS: Readonly<Record<(typeof SCREEN_KINDS)[number], StoryScreen>> = {
  phone: {
    kind: 'phone', owner: 'Vovó Lia', notification: { app: 'Recado', text: SIXTY }, video: { title: 'A pipa mais alta do bairro' },
    bubbles: [{ from: 'them', text: SIXTY }, { from: 'me', text: SIXTY }],
  },
  message: { kind: 'message', from: 'Nina', text: SIXTY },
  news: { kind: 'news', source: 'Jornal do Bairro', headline: 'Pipa gigante assusta passarinhos e alegra a turma toda do parque'.slice(0, 80) },
};
const ASPECTS = ['16:9', '9:16'].map((text) => AspectRatio.of(text));

const EACH = ASPECTS.flatMap((aspect) => SCREEN_KINDS.map((kind) => ({ aspect, kind })));

for (const { aspect, kind } of EACH) {
  test(`the ${kind} screen is inside the safe area, fits, and nothing overlaps in ${aspect.text()}`, () => {
    const boxes = ScreenLayout.for(SCREENS[kind], aspect).boxes();
    assert.deepEqual(boxes.outsideOf(SafeArea.for(aspect)), []);
    assert.deepEqual(boxes.overlappingPairs(), []);
    assert.deepEqual(boxes.overflowingTexts(), []);
  });
}

test('a phone with four 60-character bubbles fits in both aspects', () => {
  const bubbles = (['them', 'me', 'them', 'me'] as const).map((from) => ({ from, text: SIXTY }));
  for (const aspect of ASPECTS) {
    const boxes = ScreenLayout.for({ kind: 'phone', bubbles }, aspect).boxes();
    assert.deepEqual(boxes.overflowingTexts(), [], aspect.text());
    assert.deepEqual(boxes.outsideOf(SafeArea.for(aspect)), [], aspect.text());
  }
});

test('the boxes are labelled "tela (…)"', () => {
  const everything = Box.of('tudo', { x: 0, y: 0, width: 1920, height: 1080 });
  for (const kind of SCREEN_KINDS) {
    const found = ScreenLayout.for(SCREENS[kind], ASPECTS[0]!).boxes().overlapping(everything);
    assert.ok(found.length > 0 && found.every((box) => /^tela \(.+\)$/.test(box.label)), kind);
  }
});

test('16:9: a 520 px panel on the right by default and on the left when asked, centred above the caption', () => {
  const [horizontal] = ASPECTS;
  const safe = SafeArea.for(horizontal!);
  const right = ScreenLayout.for(SCREENS.message, horizontal!).panel;
  const left = ScreenLayout.for({ ...SCREENS.message, side: 'left' }, horizontal!).panel;
  assert.equal(right.width, 520);
  assert.equal(right.x + right.width, safe.x + safe.width);
  assert.equal(left.x, safe.x);
  assert.ok(right.y + right.height <= 880);
});

test('9:16: a 760 px panel at the top of the safe area, below the tallest HUD when the scene has one', () => {
  const vertical = AspectRatio.of('9:16');
  const plain = ScreenLayout.for(SCREENS.message, vertical).panel;
  assert.equal(plain.width, 760);
  assert.equal(plain.y, SafeArea.for(vertical).y);
  const underHud = ScreenLayout.for(SCREENS.message, vertical, { hud: true }).panel;
  const hud = HudLayout.for(TALLEST_HUD, vertical).panel;
  assert.ok(underHud.y >= hud.y + hud.height);
});

test('the schema rejects five bubbles, an unknown kind and an extra key', () => {
  const bubble = { from: 'me', text: 'oi' };
  assert.equal(screenSchema.safeParse({ kind: 'phone', bubbles: [bubble, bubble, bubble, bubble, bubble] }).success, false);
  assert.equal(screenSchema.safeParse({ kind: 'tablet' }).success, false);
  assert.equal(screenSchema.safeParse({ kind: 'message', from: 'A', text: 'b', extra: 1 }).success, false);
  assert.equal(screenSchema.safeParse({ kind: 'phone', bubbles: [{ from: 'me', text: 'x'.repeat(61) }] }).success, false);
  assert.equal(screenSchema.safeParse({ kind: 'news', source: 'x'.repeat(25), headline: 'h' }).success, false);
  assert.equal(screenSchema.safeParse({ ...SCREENS.phone, side: 'left' }).success, true);
});
