import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SafeArea } from '../../../src/domain/layout/SafeArea.ts';
import { ScreenLayout, type ScreenDrawing } from '../../../src/domain/scenario/ScreenLayout.ts';
import type { PhoneScreen } from '../../../src/domain/script/StoryScreens.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';
import { screenSchema } from '../../../src/infrastructure/schema/screenSchema.ts';

const ASPECTS = ['16:9', '9:16'].map((text) => AspectRatio.of(text));
const COLUMNS = ['Data', 'O que aconteceu', 'Quantos', 'Conferido por'];
const roles = (drawing: ScreenDrawing) => drawing.items.map(({ role }) => role);
const texts = (drawing: ScreenDrawing, role: string) => drawing.items.filter((item) => item.role === role).map((item) => item.text?.fit.lines.join(' '));
const valid = (screen: object) => screenSchema.safeParse({ kind: 'phone', ...screen }).success;

test('the phone takes a status, a photo and a sheet', () => {
  assert.ok(valid({ status: { battery: 7, signal: false } }));
  assert.ok(valid({ status: { dark: true } }));
  assert.ok(valid({ status: { battery: 4 }, photo: { drawing: 'cup', caption: 'Melhor tia do mundo' } }));
  assert.ok(valid({ status: { battery: 4 }, sheet: { columns: COLUMNS, highlight: 3 } }));
  assert.ok(valid({ status: { battery: 5 }, notification: { app: 'Bateria', text: 'Bateria fraca: 5%' } }));
});

test('the status, the photo and the sheet refuse what they cannot draw', () => {
  for (const status of [{ battery: 101 }, { battery: -1 }, { battery: 7.5 }, { signal: true }, { dark: false }, { light: 1 }]) assert.ok(!valid({ status }), JSON.stringify(status));
  assert.ok(!valid({ photo: { drawing: 'cup', caption: 'x'.repeat(31) } }));
  assert.ok(!valid({ photo: { drawing: 'Caneca' } }));
  assert.ok(!valid({ sheet: { columns: [...COLUMNS, 'Mais'] } }));
  assert.ok(!valid({ sheet: { columns: [] } }));
  assert.ok(!valid({ sheet: { columns: COLUMNS, highlight: 4 } }));
});

test('only one of bubbles, video, photo and sheet at a time (bubbles under a video, as before, still pass)', () => {
  const one = { bubbles: [{ from: 'me', text: 'Oi' }], video: { title: 'Vídeo' }, photo: { drawing: 'cup' }, sheet: { columns: ['A'] } };
  const pairs = Object.entries(one).flatMap(([first, a], index) => Object.entries(one).slice(index + 1).map(([second, b]) => ({ [first]: a, [second]: b })));
  const [older, ...newer] = pairs;
  assert.deepEqual(Object.keys(older!), ['bubbles', 'video']);
  assert.ok(valid(older!));
  assert.equal(newer.length, 5);
  for (const pair of newer) assert.ok(!valid(pair), Object.keys(pair).join(' + '));
  const result = screenSchema.safeParse({ kind: 'phone', ...newer[0] });
  assert.match(JSON.stringify(result.error?.issues), /só um de bubbles, video, photo ou sheet/);
});

for (const aspect of ASPECTS) {
  const safe = SafeArea.for(aspect);
  const fine = (drawing: ScreenDrawing) => {
    assert.deepEqual(drawing.boxes().outsideOf(safe), [], aspect.text());
    assert.deepEqual(drawing.boxes().overflowingTexts(), [], aspect.text());
  };

  test(`${aspect.text()}: 7%, 5% and 4% read in the status row, at the top, with the signal and the battery`, () => {
    for (const battery of [7, 5, 4]) {
      const drawing = ScreenLayout.for({ kind: 'phone', status: { battery, signal: false } }, aspect);
      assert.deepEqual(texts(drawing, 'status-battery-text'), [`${battery}%`]);
      assert.deepEqual(roles(drawing).slice(0, 4), ['status-no-signal', 'status-battery-text', 'status-battery', 'status-battery-fill']);
      const percent = drawing.items.find((item) => item.role === 'status-battery-text')!;
      assert.ok(percent.text!.fit.size >= (aspect.vertical() ? 30 : 24), `${percent.text!.fit.size}`);
      fine(drawing);
    }
  });

  test(`${aspect.text()}: the battery fill is its share of the battery; a full signal draws bars`, () => {
    const drawing = ScreenLayout.for({ kind: 'phone', status: { battery: 50 } }, aspect);
    const [battery] = drawing.items.filter((item) => item.role === 'status-battery');
    const [fill] = drawing.items.filter((item) => item.role === 'status-battery-fill');
    assert.ok(Math.abs(fill!.rectangle.width / battery!.rectangle.width - 0.5) < 0.15);
    assert.equal(roles(drawing)[0], 'status-signal');
  });

  test(`${aspect.text()}: a dark phone is its black glass alone, as wide as a lit one`, () => {
    const lit = ScreenLayout.for({ kind: 'phone', status: { battery: 5 }, bubbles: [{ from: 'me', text: 'Oi' }] }, aspect);
    const dark = ScreenLayout.for({ kind: 'phone', status: { battery: 5, dark: true }, bubbles: [{ from: 'me', text: 'Oi' }] }, aspect);
    assert.deepEqual(roles(dark), ['dark']);
    assert.equal(dark.panel.width, lit.panel.width);
    assert.ok(dark.panel.height >= 300, `${dark.panel.height}`);
    fine(dark);
  });

  test(`${aspect.text()}: a photo shows its library drawing with its caption under it`, () => {
    const screen: PhoneScreen = { kind: 'phone', status: { battery: 7 }, photo: { drawing: 'cup', caption: 'Melhor tia do mundo' } };
    const drawing = ScreenLayout.for(screen, aspect);
    const photo = drawing.items.find((item) => item.role === 'photo')!;
    assert.equal(photo.art, 'cup');
    assert.deepEqual(texts(drawing, 'photo-caption'), ['Melhor tia do mundo']);
    const caption = drawing.items.find((item) => item.role === 'photo-caption')!;
    assert.ok(caption.rectangle.y >= photo.rectangle.y + photo.rectangle.height);
    fine(drawing);
  });

  test(`${aspect.text()}: a sheet heads its four columns, blank rows under them, the highlighted column marked`, () => {
    const drawing = ScreenLayout.for({ kind: 'phone', status: { battery: 4 }, sheet: { columns: COLUMNS, highlight: 3 } }, aspect);
    assert.deepEqual([...texts(drawing, 'sheet-head'), ...texts(drawing, 'sheet-head-high')], COLUMNS);
    const heads = drawing.items.filter((item) => item.role.startsWith('sheet-head'));
    assert.equal(new Set(heads.map((item) => item.text!.fit.size)).size, 1, 'one letter size across the heads');
    assert.equal(new Set(heads.map((item) => item.rectangle.height)).size, 1, 'one height across the heads');
    const marked = drawing.items.filter((item) => item.role === 'sheet-cell-high');
    assert.ok(marked.length >= 3 && marked.every((cell) => cell.rectangle.x === heads[3]!.rectangle.x));
    fine(drawing);
  });
}

test('9:16 above two heads: a photo and a sheet still fit, smaller', () => {
  const aspect = AspectRatio.of('9:16');
  for (const screen of [{ kind: 'phone', status: { battery: 4 }, sheet: { columns: COLUMNS, highlight: 3 } }, { kind: 'phone', photo: { drawing: 'cup', caption: 'Melhor tia do mundo' } }] as const) {
    const drawing = ScreenLayout.for(screen, aspect, { ceiling: 1100 });
    assert.deepEqual(drawing.boxes().overflowingTexts(), [], JSON.stringify(screen));
  }
});

test('9:16 above a head: the off glass and a photo get shorter to stay clear of it', () => {
  const aspect = AspectRatio.of('9:16');
  for (const screen of [{ kind: 'phone', status: { dark: true } }, { kind: 'phone', status: { battery: 7 }, photo: { drawing: 'cup', caption: 'Melhor tia do mundo' } }] as const) {
    const open = ScreenLayout.for(screen, aspect);
    const tight = ScreenLayout.for(screen, aspect, { ceiling: 700 });
    assert.ok(tight.panel.y + tight.panel.height <= 700 - 80, `${tight.panel.y + tight.panel.height}`);
    assert.ok(tight.panel.height < open.panel.height);
    assert.deepEqual(tight.boxes().overflowingTexts(), [], JSON.stringify(screen));
  }
});

test('the sheet keeps clear of the glass edge and its round corners: a margin at the sides and under the last row', () => {
  for (const aspect of ASPECTS) {
    const drawing = ScreenLayout.for({ kind: 'phone', status: { battery: 4 }, sheet: { columns: COLUMNS, highlight: 3 } }, aspect);
    const glass = { left: drawing.panel.x + drawing.inset / 2, right: drawing.panel.x + drawing.panel.width - drawing.inset / 2, bottom: drawing.panel.y + drawing.panel.height - drawing.inset / 2 };
    const cells = drawing.items.filter((item) => item.role.startsWith('sheet-'));
    const right = Math.max(...cells.map(({ rectangle }) => rectangle.x + rectangle.width));
    const left = Math.min(...cells.map(({ rectangle }) => rectangle.x));
    const bottom = Math.max(...cells.filter((item) => item.role.startsWith('sheet-cell')).map(({ rectangle }) => rectangle.y + rectangle.height));
    assert.ok(glass.right - right >= drawing.inset, `${aspect.text()} right ${glass.right - right}`);
    assert.ok(left - glass.left >= drawing.inset, `${aspect.text()} left ${left - glass.left}`);
    assert.ok(glass.bottom - bottom >= drawing.inset, `${aspect.text()} bottom ${glass.bottom - bottom}`);
  }
});
