import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DiskKnowledgeBase } from '../../../src/infrastructure/knowledge/DiskKnowledgeBase.ts';
import { knowledgeSection } from '../../../src/domain/knowledge/knowledgeSection.ts';

const KNOWLEDGE = fileURLToPath(new URL('../../../knowledge', import.meta.url));
// The package's base, read with an empty personal folder (never the real one).
const shipped = new DiskKnowledgeBase({ shipped: KNOWLEDGE, user: join(tmpdir(), 'gizzy-no-personal-knowledge') });

type Folders = Readonly<{ knowledge: string; user: string; root: string; base: DiskKnowledgeBase }>;

async function withCopy(use: (folders: Folders) => Promise<void>): Promise<void> {
  const root = await mkdtemp(join(tmpdir(), 'gizzy-knowledge-'));
  try {
    await cp(KNOWLEDGE, join(root, 'knowledge'), { recursive: true });
    const [knowledge, user] = [join(root, 'knowledge'), join(root, 'pessoal')];
    await use({ knowledge, user, root, base: new DiskKnowledgeBase({ shipped: knowledge, user }) });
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
  const ledger = await shipped.read({ shipped: true });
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

const draft = (rule: string) => ({ date: '2026-12-02', origin: 'EP1', kinds: ['kids' as const, 'story' as const], outcome: 'erro' as const, what: 'x', rule, why: 'y', check: 'z', checkMode: 'revisao' as const, severity: 'alta' as const });
const snapshot = async (folder: string) => Promise.all(['lessons.json', 'series/gizzycera/lessons.json'].map((file) => readFile(join(folder, file), 'utf8')));

test('a lesson without a series goes to the personal ledger (U001...), never into the shipped base', async () => {
  await withCopy(async ({ knowledge, user, base }) => {
    const before = await snapshot(knowledge);
    const { ledger } = (await base.read({})).adding(draft('Regra pessoal.'));
    assert.equal(ledger.lessons()[0]!.id, 'U001');
    assert.equal(await base.write({}, ledger), join(user, 'lessons.json'));
    assert.deepEqual(await snapshot(knowledge), before, 'the shipped folder is untouched');
    const lessons = (await base.forProject({ kind: 'kids' })).lessons;
    assert.ok(lessons.findIndex(({ id }) => id === 'U001') < lessons.findIndex(({ id }) => id === 'L001'), 'personal lessons before the shipped ones');
  });
});

test('a lesson of a series, shipped or not, goes next to the series file (P001...); the shipped series ledger stays as it was', async () => {
  await withCopy(async ({ knowledge, root, base }) => {
    const before = await snapshot(knowledge);
    const series = join(root, 'series.pt-BR.json');
    await writeFile(series, JSON.stringify({ version: 1, name: 'Gizzycera' }));
    const { ledger } = (await base.read({ series })).adding(draft('Regra da pasta da série.'));
    assert.equal(await base.write({ series }, ledger), join(root, 'lessons.json'));
    assert.deepEqual(await snapshot(knowledge), before);
    const knowledgeOf = await base.forProject({ kind: 'kids', series });
    assert.deepEqual(knowledgeOf.lessons.slice(0, 2).map(({ id }) => id), ['P001', 'S001'], 'the series folder, then the shipped series, then the globals');
    assert.ok(knowledgeOf.lessons.some(({ id }) => id === 'L001'));
  });
});

test('layering: the shipped base, then the personal ledger, then the series; superseded and other-kind lessons left out', async () => {
  await withCopy(async ({ root, base }) => {
    const series = join(root, 'minha.pt-BR.json');
    await writeFile(series, JSON.stringify({ version: 1, name: 'Minha Série' }));
    await base.write({}, (await base.read({})).adding({ ...draft('Só para aulas.'), kinds: ['course'] }).ledger);
    await base.write({ series }, (await base.read({ series })).adding(draft('Da série.')).ledger);
    const kids = await base.forProject({ kind: 'kids', series });
    assert.equal(kids.lessons[0]!.rule, 'Da série.');
    assert.equal(kids.series?.summary, undefined, 'only a shipped series has a summary');
    assert.ok(!kids.lessons.some(({ rule }) => rule === 'Só para aulas.'));
    assert.ok((await base.forProject({ kind: 'course' })).lessons.some(({ rule }) => rule === 'Só para aulas.'));
  });
});

test('only the team, with shipped: true, writes into the shipped base (its global or its series ledger)', async () => {
  await withCopy(async ({ knowledge, root, base }) => {
    const series = join(root, 'series.pt-BR.json');
    await writeFile(series, JSON.stringify({ version: 1, name: 'Gizzycera' }));
    const seriesLedger = await base.read({ series, shipped: true });
    assert.equal(await base.write({ series, shipped: true }, seriesLedger.adding(draft('Nova.')).ledger), join(knowledge, 'series/gizzycera/lessons.json'));
    const global = await base.read({ shipped: true });
    assert.equal(global.lessons()[0]!.id, 'L001');
    assert.equal(await base.write({ shipped: true }, global.adding(draft('Da equipe.')).ledger), join(knowledge, 'lessons.json'));
    const saved = JSON.parse(await readFile(join(knowledge, 'lessons.json'), 'utf8'));
    assert.equal(saved.lessons.length, global.lessons().length + 1);
  });
});

test('a broken ledger is refused with the file named', async () => {
  await withCopy(async ({ knowledge }) => {
    const file = join(knowledge, 'lessons.json');
    const json = JSON.parse(await readFile(file, 'utf8'));
    json.lessons.splice(3, 1);
    await writeFile(file, JSON.stringify(json));
    await assert.rejects(new DiskKnowledgeBase({ shipped: knowledge, user: join(knowledge, 'pessoal') }).forProject({ kind: 'kids' }), /lessons\.json.*L004/);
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
