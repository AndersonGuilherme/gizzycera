import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SafeArea } from '../../../src/domain/layout/SafeArea.ts';
import { ScreenLayout } from '../../../src/domain/scenario/ScreenLayout.ts';
import type { StoryScreen } from '../../../src/domain/script/StoryScreens.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';
import { screenSchema } from '../../../src/infrastructure/schema/screenSchema.ts';

const NOTICE: StoryScreen = { kind: 'phone', status: { battery: 7, signal: false }, notification: { app: 'Telefone', text: 'Sem serviço' } };
const sizeOf = (screen: StoryScreen, aspect: string, role: string): number =>
  ScreenLayout.for(screen, AspectRatio.of(aspect)).items.find((item) => item.role === role)!.text!.fit.size;

test('a large phone writes its notification much bigger, in both aspects, and it still fits', () => {
  for (const aspect of ['16:9', '9:16']) {
    assert.ok(sizeOf({ ...NOTICE, large: true }, aspect, 'banner-text') >= 1.4 * sizeOf(NOTICE, aspect, 'banner-text'));
    assert.ok(sizeOf({ ...NOTICE, large: true }, aspect, 'status-battery-text') > sizeOf(NOTICE, aspect, 'status-battery-text'));
    const boxes = ScreenLayout.for({ ...NOTICE, large: true }, AspectRatio.of(aspect)).boxes();
    assert.deepEqual(boxes.overflowingTexts(), []);
    assert.deepEqual(boxes.outsideOf(SafeArea.for(AspectRatio.of(aspect))), []);
  }
});

test('in 9:16 a large phone above a character still clears the heads', () => {
  const layout = ScreenLayout.for({ ...NOTICE, large: true }, AspectRatio.of('9:16'), { ceiling: 900 });
  assert.ok(layout.panel.y + layout.panel.height <= 900 - 80);
  assert.deepEqual(layout.boxes().overflowingTexts(), []);
});

test('only a phone may be large', () => {
  assert.equal(screenSchema.safeParse({ ...NOTICE, large: true }).success, true);
  assert.equal(screenSchema.safeParse({ kind: 'message', from: 'Nina', text: 'Oi', large: true }).success, false);
  assert.equal(screenSchema.safeParse({ ...NOTICE, large: false }).success, false);
});
