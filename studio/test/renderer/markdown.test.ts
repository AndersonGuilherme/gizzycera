import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { blocksOf, spansOf } from '../../src/renderer/guide/markdown.ts';

test('headings, paragraphs (joined lines), lists (ordered or not, with continued lines) and tables', () => {
  const text = '# Título\n\nUma frase\nque continua.\n\n## Seção\n\n- um\n- dois\n  continua\n\n1. **Primeiro.** Texto\n2. Segundo\n\n| A | B |\n|---|---|\n| x | y |\n';
  assert.deepEqual(blocksOf(text), [
    { kind: 'heading', level: 1, text: 'Título' },
    { kind: 'paragraph', text: 'Uma frase que continua.' },
    { kind: 'heading', level: 2, text: 'Seção' },
    { kind: 'list', ordered: false, items: ['um', 'dois continua'] },
    { kind: 'list', ordered: true, items: ['**Primeiro.** Texto', 'Segundo'] },
    { kind: 'table', rows: [['A', 'B'], ['x', 'y']] },
  ]);
});

test('inline bold, italic and code become spans; the text is never HTML', () => {
  assert.deepEqual(spansOf('a **b** *c* `d` <e>'), [
    { text: 'a ' }, { text: 'b', bold: true }, { text: ' ' }, { text: 'c', italic: true }, { text: ' ' }, { text: 'd', code: true }, { text: ' <e>' },
  ]);
});

test("core's knowledge base guides parse: the story pillars have their headings and the fifteen pillars as a list", async () => {
  const text = await readFile(new URL('../../../core/knowledge/oficio/historia.md', import.meta.url), 'utf8');
  const blocks = blocksOf(text);
  assert.ok(blocks.some((block) => block.kind === 'heading' && block.text === 'Os 15 pilares'));
  const pillars = blocks.find((block) => block.kind === 'list' && block.ordered);
  assert.equal(pillars?.kind === 'list' && pillars.items.length, 15);
});

test("the knowledge base's checklist is grouped by area, in order, every item with its question", async () => {
  const { checklistAreas } = await import('../../src/renderer/guide/checklist.ts');
  const text = await readFile(new URL('../../../core/knowledge/checklist.json', import.meta.url), 'utf8');
  const areas = checklistAreas(text);
  assert.equal(areas[0]?.area, 'Narrativa');
  assert.ok(areas.some(({ area }) => area === 'Primeira leitura (G2.5)'));
  assert.equal(areas.reduce((sum, { items }) => sum + items.length, 0), (JSON.parse(text) as { items: unknown[] }).items.length);
  assert.deepEqual(checklistAreas('{"items": [{"id": 1}]}'), []);
});

test('the step-by-step page the guide opens on is in the knowledge base and parses', async () => {
  const text = await readFile(new URL('../../../core/knowledge/roteiro-passo-a-passo.md', import.meta.url), 'utf8');
  const blocks = blocksOf(text);
  assert.deepEqual(blocks[0], { kind: 'heading', level: 1, text: 'Como montar um roteiro sozinho' });
  assert.ok(blocks.some((block) => block.kind === 'list' && block.ordered && block.items.length === 9));
});
