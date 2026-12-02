import { test } from 'node:test';
import assert from 'node:assert/strict';
import { knowledgeSection, type ProjectKnowledge } from '../../../src/domain/knowledge/knowledgeSection.ts';
import type { Lesson } from '../../../src/domain/knowledge/Lesson.ts';

const lesson = (id: string, severity: Lesson['severity'], rule = `regra ${id}`): Lesson => ({
  id, date: '2026-12-01', origin: 'EP002', kinds: ['kids'], outcome: 'erro', what: 'x', rule, why: 'y', check: `conferir ${id}`, checkMode: 'revisao', severity, status: 'ativa',
});

const KNOWLEDGE: ProjectKnowledge = {
  kind: 'kids',
  documents: [{ file: 'oficio/historia.md', text: '# Ofício\n\n## Pilares\nMostrar, não contar.' }],
  series: { name: 'Gizzycera', summary: '# Série Gizzycera\nAndy, Stella e Nini.' },
  checklist: [{ id: 'ritmo-reticencias', area: 'Ritmo medido', question: 'Nenhuma reticência de efeito?', kinds: ['kids'], mode: 'auto', craft: 'ellipsis' }, { id: 'narrativa-gancho', area: 'Narrativa', question: 'Existe um gancho?', kinds: ['kids'], mode: 'revisao' }],
  lessons: [lesson('S001', 'baixa'), lesson('L001', 'alta'), lesson('L002', 'media')],
};

test('the section wraps the documents, the series, the checklist and the lessons as data, headings pushed down', () => {
  const section = knowledgeSection(KNOWLEDGE);
  assert.match(section, /^# Knowledge base\n/);
  assert.match(section, /<knowledge-base>[\s\S]*<\/knowledge-base>$/);
  assert.match(section, /^### Ofício$/m);
  assert.match(section, /^#### Pilares$/m);
  assert.match(section, /Andy, Stella e Nini\./);
  assert.match(section, /- \[auto\] Nenhuma reticência de efeito\? \(ritmo-reticencias\)/);
  assert.match(section, /- \[revisão\] Existe um gancho\? \(narrativa-gancho\)/);
  assert.doesNotMatch(section, /ficaram de fora/);
});

test('the lessons keep the layered order (the series first) and say the rule, the severity and how it is checked', () => {
  const section = knowledgeSection(KNOWLEDGE);
  const order = ['S001', 'L001', 'L002'].map((id) => section.indexOf(`- ${id} (`));
  assert.ok(order.every((place, index) => place > 0 && (index === 0 || place > order[index - 1]!)), section);
  assert.match(section, /- L001 \(alta\): regra L001 Conferir: conferir L001/);
});

test('the section names the project kind and says the format rules and the target duration still win', () => {
  const section = knowledgeSection(KNOWLEDGE);
  assert.match(section, /kind: kids/);
  assert.match(section, /JSON schema/);
  assert.match(section, /target duration/);
});

test('over the budget, low-severity lessons go first, then documents; high-severity lessons, the series and the checklist stay', () => {
  const long = { ...KNOWLEDGE, documents: [{ file: 'grande.md', text: 'x'.repeat(600) }], lessons: [lesson('L001', 'alta'), lesson('L002', 'baixa', 'b'.repeat(400))] };
  const full = knowledgeSection(long, 100_000);
  const tight = knowledgeSection(long, full.length - 200);
  assert.doesNotMatch(tight, /- L002/);
  assert.match(tight, /x{600}/);
  assert.match(tight, /1 lição\(ões\) e 0 documento\(s\) ficaram de fora/);
  const tighter = knowledgeSection(long, full.length - 700);
  assert.doesNotMatch(tighter, /x{600}/);
  assert.match(tighter, /- L001 \(alta\)/);
  assert.match(tighter, /Andy, Stella e Nini/);
  assert.match(tighter, /Existe um gancho\?/);
});

test('without a series, documents, checklist or lessons, their parts are left out', () => {
  const section = knowledgeSection({ kind: 'course', documents: [], checklist: [], lessons: [] });
  assert.doesNotMatch(section, /Série|Checklist|Lições/);
});
