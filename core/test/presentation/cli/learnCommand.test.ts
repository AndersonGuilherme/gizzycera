import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { learnCommand } from '../../../src/presentation/cli/commands/learnCommand.ts';

const CORE = fileURLToPath(new URL('../../../', import.meta.url));
const TEMPORARY: string[] = [];
after(() => TEMPORARY.forEach((folder) => rmSync(folder, { recursive: true, force: true })));

// A copy of the shipped knowledge base and an empty personal folder: no test writes into the package or the home.
function copy(): Readonly<{ root: string; knowledge: string; user: string; overrides: Readonly<{ knowledge: string; userKnowledge: string }> }> {
  const root = mkdtempSync(join(tmpdir(), 'gizzy-learn-'));
  TEMPORARY.push(root);
  cpSync(join(CORE, 'knowledge'), join(root, 'knowledge'), { recursive: true });
  const [knowledge, user] = [join(root, 'knowledge'), join(root, 'pessoal')];
  return { root, knowledge, user, overrides: { knowledge, userKnowledge: user } };
}

async function printed(run: () => Promise<void>): Promise<string> {
  const lines: string[] = [];
  const log = console.log;
  console.log = (message: string) => void lines.push(message);
  try {
    await run();
  } finally {
    console.log = log;
  }
  return lines.join('\n');
}

const ledger = (file: string) => JSON.parse(readFileSync(file, 'utf8')).lessons as Array<Record<string, unknown>>;

const ARGS = ['add', '--regra', 'Toda parte abre nomeando quem fala.', '--aconteceu', 'A Parte 3 confundiu.', '--porque', 'É vista sozinha.', '--conferir', 'gizzy qa craft', '--gravidade', 'alta', '--tipos', 'infantil,historia', '--origem', 'EP003', '--data', '2026-12-05'];

test('gizzy learn add: by default the lesson goes to the personal ledger, and the shipped base is not written', async () => {
  const { knowledge, user, overrides } = copy();
  const shippedBefore = readFileSync(join(knowledge, 'lessons.json'), 'utf8');
  const output = await printed(() => learnCommand(ARGS, overrides));
  assert.equal(readFileSync(join(knowledge, 'lessons.json'), 'utf8'), shippedBefore);
  const [added] = ledger(join(user, 'lessons.json'));
  assert.deepEqual([added!.id, added!.rule, added!.kinds, added!.severity, added!.origin, added!.date, added!.status, added!.outcome], ['U001', 'Toda parte abre nomeando quem fala.', ['kids', 'story'], 'alta', 'EP003', '2026-12-05', 'ativa', 'erro']);
  assert.match(output, /U001 \(alta\): Toda parte abre nomeando quem fala\. → .*pessoal.*lessons\.json/);
});

test('gizzy learn add --embarcada: the team writes into the shipped global ledger with the next id', async () => {
  const { knowledge, overrides } = copy();
  const before = ledger(join(knowledge, 'lessons.json')).length;
  await printed(() => learnCommand([...ARGS, '--embarcada'], overrides));
  const lessons = ledger(join(knowledge, 'lessons.json'));
  assert.equal(lessons.length, before + 1);
  assert.equal(lessons.at(-1)!.rule, 'Toda parte abre nomeando quem fala.');
});

test('gizzy learn add --substitui marks the old lesson superseded, never removing it', async () => {
  const { knowledge, overrides } = copy();
  await printed(() => learnCommand(['add', '--regra', 'Pausa de 0,22 s.', '--substitui', 'L001', '--embarcada'], overrides));
  const lessons = ledger(join(knowledge, 'lessons.json'));
  assert.deepEqual([lessons[0]!.status, lessons[0]!.replacedBy], ['substituida', lessons.at(-1)!.id]);
});

test('gizzy learn template writes the retrospective of a project, and gizzy learn retro turns it into lessons of the series', async () => {
  const { root, overrides } = copy();
  const project = join(root, 'pilot');
  cpSync(join(CORE, 'examples/sneeze-kite/pt-BR'), project, { recursive: true, filter: (path) => !path.includes('/voice') && !path.includes('/output') });
  cpSync(join(CORE, 'examples/sneeze-kite/series.pt-BR.json'), join(root, 'series.pt-BR.json'));
  await printed(() => learnCommand(['template', project], overrides));
  const retro = join(project, 'retrospectiva.md');
  const template = readFileSync(retro, 'utf8');
  assert.match(template, /^# Retrospectiva — O Atchim do Fofo/);
  assert.match(template, /Vale para: infantil/);
  writeFileSync(retro, template.replace('## Lição:\n', '## Lição: O espirro grande precisa de causa visível.\n'));
  const output = await printed(() => learnCommand(['retro', retro, '--serie', join(root, 'series.pt-BR.json')], overrides));
  const series = join(root, 'lessons.json');
  assert.ok(existsSync(series), 'a series keeps its lessons next to its file');
  assert.deepEqual(ledger(series).map(({ id, rule, kinds }) => [id, rule, kinds]), [['P001', 'O espirro grande precisa de causa visível.', ['kids']]]);
  assert.match(output, /1 lição\(ões\) adicionada\(s\)/);
});

test('gizzy learn template refuses to overwrite a retrospective; gizzy learn list shows the lessons of a kind', async () => {
  const { root, overrides } = copy();
  const project = join(root, 'pilot');
  cpSync(join(CORE, 'examples/sneeze-kite/pt-BR'), project, { recursive: true, filter: (path) => !path.includes('/voice') && !path.includes('/output') });
  writeFileSync(join(project, 'retrospectiva.md'), 'já existe');
  await assert.rejects(learnCommand(['template', project], overrides), /já existe/);
  const output = await printed(() => learnCommand(['list', '--tipo', 'aula', '--embarcada'], overrides));
  assert.match(output, /L001 \(alta, ativa\)/);
  assert.doesNotMatch(output, /L020 /, 'a kids-only lesson is not a course lesson');
});

test('wrong usage exits with 2 and lists the subcommands', () => {
  const run = spawnSync(process.execPath, ['src/presentation/cli/gizzy.ts', 'learn', 'oops'], { cwd: CORE, encoding: 'utf8' });
  assert.equal(run.status, 2);
  assert.match(run.stderr, /gizzy learn add/);
  assert.match(run.stderr, /gizzy learn retro/);
});

test('the personal knowledge folder: GIZZY_KNOWLEDGE_DIR (the Studio sets it), else ~/.config/gizzycera/knowledge', async () => {
  const { userKnowledgeFolder } = await import('../../../src/presentation/cli/composition/knowledge.ts');
  assert.equal(userKnowledgeFolder({ GIZZY_KNOWLEDGE_DIR: '/dados/gizzycera/knowledge' }, '/home/ana'), '/dados/gizzycera/knowledge');
  assert.equal(userKnowledgeFolder({}, '/home/ana'), join('/home/ana', '.config', 'gizzycera', 'knowledge'));
});
