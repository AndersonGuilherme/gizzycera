import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CAPTION_LAYOUTS } from '../../../src/domain/caption/captionLayouts.ts';
import { documentLayout } from '../../../src/domain/insert/documentLayout.ts';
import { writeOnOf, writtenShare, WRITE_FRAMES } from '../../../src/domain/insert/documentWriteOn.ts';
import { insertArea, InsertLayout } from '../../../src/domain/insert/insertLayout.ts';
import { Box, type Rectangle } from '../../../src/domain/layout/Box.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';
import { DAY_ONE, P8_AFTER, P8_BEFORE } from './documentSamples.ts';

const ASPECTS = ['16:9', '9:16'] as const;
const plain = ({ x, y, width, height }: Rectangle): Rectangle => ({ x, y, width, height });
const inside = (inner: Rectangle, outer: Rectangle): boolean =>
  inner.x >= outer.x - 0.5 && inner.y >= outer.y - 0.5 && inner.x + inner.width <= outer.x + outer.width + 0.5 && inner.y + inner.height <= outer.y + outer.height + 0.5;
const overlaps = (one: Rectangle, other: Rectangle): boolean => Box.of('a', plain(one)).overlaps(Box.of('b', plain(other)));
const sizes = () => undefined;

test('two pages sit side by side in 16:9 and one above the other in 9:16, apart and inside the insert area', () => {
  const [wide, tall] = ASPECTS.map((text) => documentLayout(P8_AFTER, insertArea(AspectRatio.of(text)), AspectRatio.of(text)).pages.map(({ sheet }) => sheet));
  assert.equal(wide![0]!.y, wide![1]!.y);
  assert.ok(wide![0]!.x + wide![0]!.width < wide![1]!.x, 'side by side');
  assert.equal(tall![0]!.x, tall![1]!.x);
  assert.ok(tall![0]!.y + tall![0]!.height < tall![1]!.y, 'stacked');
  ASPECTS.forEach((text, index) => [wide, tall][index]!.forEach((sheet) => assert.ok(inside(sheet, insertArea(AspectRatio.of(text))))));
});

for (const text of ASPECTS) {
  const aspect = AspectRatio.of(text);

  test(`${text}: the closing parchment fits with its three hands, every word on its sheet, clear of the caption`, () => {
    const plan = InsertLayout.for({ paper: 'parchment', document: DAY_ONE, label: { text: 'Dia 1' } }, aspect, { sizes });
    const drawing = plan.document!;
    assert.deepEqual(drawing.problems, []);
    const page = drawing.pages[0]!;
    assert.deepEqual([...new Set(page.items.flatMap(({ hand }) => (hand ? [hand] : [])))].sort(), [1, 2, 3]);
    page.items.forEach((item) => assert.ok(inside(item.area, page.sheet), `${item.key} ${JSON.stringify(item.area)}`));
    assert.ok(!overlaps(page.sheet, CAPTION_LAYOUTS.words.box('Uma legenda de duas linhas, bem comprida, para ver onde ela começa.', aspect, 'story')));
    assert.ok(!overlaps(page.sheet, plan.label!.rectangle), 'the label keeps its band');
  });

  test(`${text}: a blank cell is a blank place, not a text; a struck cell keeps its words`, () => {
    const page = documentLayout({ columns: ['A', 'B'], rows: [{ cells: [{ text: 'aumento de rendimento', struck: true }, { blank: true }] }] }, insertArea(aspect), aspect).pages[0]!;
    assert.deepEqual(page.items.filter(({ role }) => role === 'cell').map(({ text, struck }) => [text, struck]), [['aumento de rendimento', true]]);
    assert.equal(page.blanks.length, 1);
  });

  test(`${text}: P8's sums fit both pages`, () => {
    assert.deepEqual(documentLayout(P8_BEFORE, insertArea(aspect), aspect).problems, []);
  });
}

test('a text too long for its column says which column; six long lines beside a margin note on a 9:16 page say they do not fit', () => {
  const long = 'Febre alta na casa do curtidor de couro';
  const crowded = { columns: ['Data', 'O que aconteceu', 'Quantos', 'Conferido por'], rows: [{ cells: [{ text: 'Segunda-feira, primeiro dia de março' }, { text: long }, { text: 'três pessoas da mesma casa e um vizinho' }, { text: 'Agnese, Ivo, o notário e o frei Tebaldo' }] }] };
  const [wide, tall] = ASPECTS.map((text) => AspectRatio.of(text));
  assert.ok(documentLayout(crowded, insertArea(tall!), tall!).problems.includes(`o texto "${long}" não cabe na coluna 2`));
  assert.deepEqual(documentLayout(crowded, insertArea(wide!), wide!).problems, []);
  const lines = { lines: Array.from({ length: 6 }, (_unused, index) => ({ text: `${index} ${'palavra '.repeat(7)}`.trim() })), notes: [{ text: 'condição', side: 'left' as const }] };
  assert.equal(documentLayout(lines, insertArea(tall!), tall!).problems.length, 6);
});

test('a beat that changes the 0 into a 6 writes on only that cell, in 12 frames at most', () => {
  const writeOn = writeOnOf(P8_BEFORE, P8_AFTER);
  assert.deepEqual([...writeOn.texts], ['p0/cell/1/1']);
  assert.deepEqual([...writeOn.strikes], []);
  assert.ok(WRITE_FRAMES <= 12);
  assert.deepEqual([0, 6, 12, 30].map(writtenShare), [0, 0.5, 1, 1]);
});

test('a document that only strikes a line writes on the strike, not the words; a document that cuts in writes on nothing', () => {
  const before = { lines: [{ text: 'aumento de rendimento' }] };
  const after = { lines: [{ text: 'aumento de rendimento', struck: true as const }, { text: 'um lote só', added: true as const }] };
  const writeOn = writeOnOf(before, after);
  assert.deepEqual([[...writeOn.texts], [...writeOn.strikes]], [['p0/line/1'], ['p0/line/0']]);
  assert.deepEqual([...writeOnOf(undefined, after).texts], []);
});

test('9:16: the closing parchment heads keep their full size, one size for the row, each inside its column', () => {
  const tall = AspectRatio.of('9:16');
  const page = documentLayout(DAY_ONE, insertArea(tall), tall).pages[0]!;
  const heads = page.items.filter(({ role }) => role === 'head');
  assert.deepEqual([...new Set(heads.map(({ fit }) => fit.size))], [heads[0]!.font.baseSize()]);
  const rules = page.rules.filter(({ x1, x2 }) => x1 === x2).map(({ x1 }) => x1);
  heads.forEach(({ area, text }) => rules.forEach((x) => assert.ok(x <= area.x - 6 || x >= area.x + area.width + 6, `${text} touches the rule at ${x}`)));
});

test('a note arrow keeps clear of the note and of the body on each side', () => {
  const tall = AspectRatio.of('9:16');
  const notes = { lines: [{ text: 'aumento de rendimento' }], notes: [{ text: 'só se chover em março', side: 'right' as const, arrow: true as const }, { text: 'antes', side: 'left' as const, arrow: true as const }] };
  const page = documentLayout(notes, insertArea(tall), tall).pages[0]!;
  const [right, left] = page.items.filter(({ role }) => role === 'note');
  const [toRight, toLeft] = page.arrows;
  assert.ok(right!.area.x - toRight!.from.x >= 14, 'the arrow leaves the right note with room');
  assert.ok(toLeft!.from.x - (left!.area.x + left!.area.width) >= 14, 'the arrow leaves the left note with room');
  assert.ok(Math.abs(toRight!.to.x - toRight!.from.x) >= 40, 'long enough to read as an arrow');
});
