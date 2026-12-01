import { test } from 'node:test';
import assert from 'node:assert/strict';
import { documentLayout } from '../../../src/domain/insert/documentLayout.ts';
import { insertArea } from '../../../src/domain/insert/insertLayout.ts';
import { AspectRatio } from '../../../src/domain/values/AspectRatio.ts';
import { documentSchema } from '../../../src/infrastructure/schema/documentSchema.ts';

const ASPECTS = ['16:9', '9:16'].map((text) => AspectRatio.of(text));
const SHEET = { title: 'Primeira folha · 1256', lines: [{ text: 'AINONOB' }] };
const sizeOf = (document: object, aspect: AspectRatio, role: string): number =>
  documentLayout(document, insertArea(aspect), aspect).pages[0]!.items.find((item) => item.role === role)!.fit.size;

test('a large document draws its words bigger than the usual size, in both aspects, and still fits', () => {
  for (const aspect of ASPECTS) {
    assert.ok(sizeOf({ ...SHEET, large: true }, aspect, 'line') >= 1.5 * sizeOf(SHEET, aspect, 'line'));
    assert.ok(sizeOf({ ...SHEET, large: true }, aspect, 'title') > sizeOf(SHEET, aspect, 'title'));
    assert.deepEqual(documentLayout({ ...SHEET, large: true }, insertArea(aspect), aspect).problems, []);
  }
});

test('a large document is never smaller than the usual one; one too full for any size reports what the usual one does', () => {
  const full = { title: 'Contagem', lines: Array.from({ length: 6 }, (_unused, index) => ({ text: `Uma linha bem comprida, a de número ${index + 1}, com nomes` })) };
  const crowded = { ...full, notes: Array.from({ length: 4 }, () => ({ text: 'uma nota de margem bem comprida aqui', side: 'left' as const })) };
  for (const aspect of ASPECTS) {
    assert.ok(sizeOf({ ...full, large: true }, aspect, 'line') >= sizeOf(full, aspect, 'line'));
    const problems = (document: object) => documentLayout(document, insertArea(aspect), aspect).problems;
    assert.deepEqual(problems({ ...crowded, large: true }), problems(crowded));
  }
});

test('the schema takes large on one page or beside two pages, and nothing else beside the pages', () => {
  assert.equal(documentSchema.safeParse({ ...SHEET, large: true }).success, true);
  assert.equal(documentSchema.safeParse({ pages: [SHEET, SHEET], large: true }).success, true);
  assert.equal(documentSchema.safeParse({ pages: [SHEET, SHEET], title: 'x' }).success, false);
  assert.equal(documentSchema.safeParse({ ...SHEET, large: false }).success, false);
});
