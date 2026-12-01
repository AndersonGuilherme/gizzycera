import { test } from 'node:test';
import assert from 'node:assert/strict';
import { documentSchema } from '../../../src/infrastructure/schema/documentSchema.ts';
import { lineSchema } from '../../../src/infrastructure/schema/scriptSchema.ts';
import { DAY_ONE, P8_AFTER } from '../../domain/insert/documentSamples.ts';

test('the closing parchment and P8 are valid documents, inside a line insert too', () => {
  assert.ok(documentSchema.safeParse(DAY_ONE).success);
  assert.ok(documentSchema.safeParse(P8_AFTER).success);
  const line = { id: 'f-01', chapter: 1, speaker: 'narrator', text: 'O pergaminho do [primeiro] dia.', insert: { paper: 'parchment', document: DAY_ONE }, beats: [{ insert: { paper: 'table', document: P8_AFTER } }] };
  assert.ok(lineSchema.safeParse(line).success);
});

test('a cell has a text or is blank, never both nor neither', () => {
  const page = (cell: object) => ({ rows: [{ cells: [cell] }] });
  assert.ok(documentSchema.safeParse(page({ blank: true })).success);
  assert.equal(documentSchema.safeParse(page({})).success, false);
  assert.equal(documentSchema.safeParse(page({ text: 'x', blank: true })).success, false);
});

test('the limits: four columns of 24, six rows, cells of 40, six lines of 60, four notes of 40, hands 1 to 4, two pages', () => {
  const bad: object[] = [
    { columns: ['a', 'b', 'c', 'd', 'e'] },
    { columns: ['x'.repeat(25)] },
    { rows: Array.from({ length: 7 }, () => ({ cells: [{ text: '1' }] })) },
    { rows: [{ cells: [{ text: 'x'.repeat(41) }] }] },
    { lines: [{ text: 'x'.repeat(61) }] },
    { notes: Array.from({ length: 5 }, () => ({ text: 'n', side: 'left' })) },
    { lines: [{ text: 'x', hand: 5 }] },
    { title: 'x'.repeat(61) },
    { pages: [{}, {}, {}] },
    { title: 'Ao lado das páginas', pages: [{}, {}] },
  ];
  bad.forEach((document) => assert.equal(documentSchema.safeParse(document).success, false, JSON.stringify(document).slice(0, 80)));
});
