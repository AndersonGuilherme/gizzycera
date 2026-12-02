import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const CORE = fileURLToPath(new URL('../../../', import.meta.url));
const gizzy = (args: string[]) => spawnSync(process.execPath, ['src/presentation/cli/gizzy.ts', ...args], { cwd: CORE, encoding: 'utf8' });

test('gizzy qa craft measures the pilot against the knowledge base and lists the review items, without changing gizzy check', () => {
  const run = gizzy(['qa', 'craft', 'examples/sneeze-kite/pt-BR']);
  assert.equal(run.status, 0, run.stderr);
  assert.match(run.stdout, /^projeto infantil da série Fofo e a Turma: medições automáticas/);
  assert.match(run.stdout, /- \[ok\] sentence-length: frase mediana de \d+ palavras; \d+% com até 4/);
  assert.match(run.stdout, /- \[ok\] part-seconds: 4 parte\(s\) entre 60 e 90 s/);
  assert.match(run.stdout, /- \[ \] Existe um gancho inicial que cria uma pergunta sem entregar a solução\? \(narrativa-gancho\)/);
  assert.match(run.stdout, /\d+ lição\(ões\) valem para este projeto/);
});

test('gizzy learn add refuses a measure the app does not take', () => {
  const run = gizzy(['learn', 'add', '--regra', 'X.', '--auto', 'achismo']);
  assert.equal(run.status, 1);
  assert.match(run.stderr, /--auto "achismo" inválido/);
});
