import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DiskKnowledgeBase } from '../../../src/infrastructure/knowledge/DiskKnowledgeBase.ts';
import { LessonLedger } from '../../../src/domain/knowledge/LessonLedger.ts';
import { knowledgeSection } from '../../../src/domain/knowledge/knowledgeSection.ts';

const KNOWLEDGE = fileURLToPath(new URL('../../../knowledge', import.meta.url));
const shipped = new DiskKnowledgeBase(KNOWLEDGE);

async function withCopy(use: (folders: Readonly<{ knowledge: string; root: string }>) => Promise<void>): Promise<void> {
  const root = await mkdtemp(join(tmpdir(), 'gizzy-knowledge-'));
  try {
    await cp(KNOWLEDGE, join(root, 'knowledge'), { recursive: true });
    await use({ knowledge: join(root, 'knowledge'), root });
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

test('the shipped base gives each kind its own documents and checklist items', async () => {
  const kids = await shipped.forProject({ kind: 'kids' });
  const course = await shipped.forProject({ kind: 'course' });
  assert.deepEqual(kids.documents.map(({ file }) => file), ['oficio/historia.md', 'oficio/estrutura.md', 'infantil.md', 'oficio/falas-e-ritmo.md']);
  assert.deepEqual(course.documents.map(({ file }) => file), ['aulas.md', 'oficio/falas-e-ritmo.md']);
  assert.ok(kids.checklist.some(({ id }) => id === 'seguranca-conduta'));
  assert.ok(!course.checklist.some(({ id }) => id === 'seguranca-conduta'));
  assert.ok(course.checklist.some(({ id }) => id === 'aula-terminal'));
  assert.ok(kids.lessons.every((lesson) => lesson.kinds.includes('kids') && lesson.status === 'ativa'));
});

test('the global ledger only grows: at least the 44 lessons seeded on 2026-12-01, in sequence', async () => {
  const ledger = await shipped.read({});
  assert.ok(ledger.lessons().length >= 44);
  assert.equal(ledger.lessons()[0]!.id, 'L001');
});

test('every auto item and every lesson with a measure names one the app takes', async () => {
  const { CRAFT_CHECKS } = await import('../../../src/application/use-cases/craft/craftAudit.ts');
  const kinds = await Promise.all((['kids', 'story', 'course'] as const).map((kind) => shipped.forProject({ kind })));
  const named = kinds.flatMap(({ checklist, lessons }) => [...checklist.map(({ craft }) => craft), ...lessons.map(({ craft }) => craft)]).filter(Boolean);
  assert.ok(named.length > 0);
  assert.deepEqual(named.filter((craft) => !(CRAFT_CHECKS as readonly string[]).includes(craft!)), []);
});

test('a project of the Gizzycera series gets the series summary and its lessons first, then the global ones', async () => {
  await withCopy(async ({ root }) => {
    await writeFile(join(root, 'series.pt-BR.json'), JSON.stringify({ version: 1, name: 'Gizzycera' }));
    await mkdir(join(root, 'ep'));
    const knowledge = await shipped.forProject({ kind: 'kids', project: join(root, 'ep'), series: '../series.pt-BR.json' });
    assert.equal(knowledge.series?.name, 'Gizzycera');
    assert.match(knowledge.series?.summary ?? '', /Éndi/);
    assert.equal(knowledge.lessons[0]!.id, 'S001');
    assert.ok(knowledge.lessons.some(({ id }) => id === 'L001'));
  });
});

test('the series of any person layers its own lessons.json, kept next to the series file', async () => {
  await withCopy(async ({ knowledge, root }) => {
    const base = new DiskKnowledgeBase(knowledge);
    const series = join(root, 'minha-serie.pt-BR.json');
    await writeFile(series, JSON.stringify({ version: 1, name: 'Minha Série' }));
    const { ledger } = LessonLedger.of('S', []).adding({ date: '2026-12-02', origin: 'EP1', kinds: ['story'], outcome: 'erro', what: 'x', rule: 'Regra própria.', why: 'y', check: 'z', checkMode: 'revisao', severity: 'alta' });
    const written = await base.write({ series }, ledger);
    assert.equal(written, join(root, 'lessons.json'));
    const knowledgeOf = await base.forProject({ kind: 'story', series });
    assert.deepEqual(knowledgeOf.lessons[0]!.rule, 'Regra própria.');
    assert.equal(knowledgeOf.series?.summary, undefined);
  });
});

test('a lesson added to the Gizzycera series goes to the shipped series ledger, not next to the series file', async () => {
  await withCopy(async ({ knowledge, root }) => {
    const base = new DiskKnowledgeBase(knowledge);
    const series = join(root, 'series.pt-BR.json');
    await writeFile(series, JSON.stringify({ version: 1, name: 'Gizzycera' }));
    const before = await base.read({ series });
    const { ledger } = before.adding({ date: '2026-12-02', origin: 'EP3', kinds: ['kids'], outcome: 'acerto', what: 'x', rule: 'Nova.', why: 'y', check: 'z', checkMode: 'revisao', severity: 'baixa' });
    assert.equal(await base.write({ series }, ledger), join(knowledge, 'series/gizzycera/lessons.json'));
    const saved = JSON.parse(await readFile(join(knowledge, 'series/gizzycera/lessons.json'), 'utf8'));
    assert.equal(saved.lessons.length, before.lessons().length + 1);
  });
});

test('a broken ledger is refused with the file named', async () => {
  await withCopy(async ({ knowledge }) => {
    const file = join(knowledge, 'lessons.json');
    const json = JSON.parse(await readFile(file, 'utf8'));
    json.lessons.splice(3, 1);
    await writeFile(file, JSON.stringify(json));
    await assert.rejects(new DiskKnowledgeBase(knowledge).forProject({ kind: 'kids' }), /lessons\.json.*L004/);
  });
});

test('the whole shipped knowledge of a Gizzycera episode fits the prompt budget: every document and every high-severity lesson', async () => {
  await withCopy(async ({ root }) => {
    await writeFile(join(root, 'series.pt-BR.json'), JSON.stringify({ version: 1, name: 'Gizzycera' }));
    const knowledge = await shipped.forProject({ kind: 'kids', series: join(root, 'series.pt-BR.json') });
    const section = knowledgeSection(knowledge);
    const left = /(\d+) lição\(ões\) e (\d+) documento\(s\) ficaram de fora/.exec(section);
    assert.equal(left?.[2] ?? '0', '0', 'every document fits');
    const high = knowledge.lessons.filter(({ severity }) => severity === 'alta');
    assert.deepEqual(high.filter(({ id }) => !section.includes(`- ${id} (alta)`)), []);
  });
});
