import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const NUCLEO = fileURLToPath(new URL('../../../', import.meta.url));

// A resolve hook that refuses any module under motor/: the run fails if a command touches the motor (its
// node_modules, onnxruntime included, are needed only by the Qwen voice).
const NO_MOTOR = `
export async function resolve(specifier, context, next) {
  const resolved = await next(specifier, context);
  if (/\\/motor\\//.test(resolved.url)) throw new Error('motor carregado: ' + resolved.url);
  return resolved;
}`;
const HOOK = `import { register } from 'node:module'; register('data:text/javascript,' + encodeURIComponent(${JSON.stringify(NO_MOTOR)}));`;

function gizzyWithoutMotor(args: string[]) {
  return spawnSync(process.execPath, ['--import', `data:text/javascript,${encodeURIComponent(HOOK)}`, 'src/presentation/cli/gizzy.ts', ...args], {
    cwd: NUCLEO, encoding: 'utf8',
  });
}

test('check runs without loading anything from motor/ (the Qwen voice is imported only to generate a voice)', () => {
  const run = gizzyWithoutMotor(['check', 'test/fixtures/minimal-project']);
  assert.doesNotMatch(run.stderr, /motor carregado/);
  assert.match(run.stdout, /0 erro\(s\)/);
  assert.equal(run.status, 0);
});

// The fixture voices were recorded before project.json named the model (the hash of a line without a model leaves it
// out), so the copy drops `voice.model`: then both lines are up to date and the voice never loads.
test('voice runs without motor/: with every line up to date, no voice model is even loaded', () => {
  const folder = mkdtempSync(join(tmpdir(), 'gizzy-voice-'));
  cpSync(join(NUCLEO, 'test/fixtures/minimal-project'), folder, { recursive: true });
  const project = JSON.parse(readFileSync(join(folder, 'project.json'), 'utf8'));
  // emotion off: the per-line style hints (on by default) would change the hash of the recorded fixture lines.
  writeFileSync(join(folder, 'project.json'), JSON.stringify({ ...project, voice: { provider: 'qwen', emotion: false } }));
  const run = gizzyWithoutMotor(['voice', folder]);
  assert.doesNotMatch(run.stderr, /motor carregado/);
  assert.match(run.stdout, /0 gerada\(s\), 2 já em dia/);
  assert.equal(run.status, 0);
});

test('setup --help, and the tool subcommands answer a wrong call with their usage (exit 2)', () => {
  const help = gizzyWithoutMotor(['setup', '--help']);
  assert.match(help.stdout, /uso: gizzy setup \[--defaults\] \[--dry-run\]/);
  assert.equal(help.status, 0);
  const qa = gizzyWithoutMotor(['qa']);
  assert.match(qa.stderr, /gizzy qa asr <pasta-do-projeto>/);
  assert.match(qa.stderr, /gizzy qa flashes <pasta-do-projeto\|video\.mp4\|video\.webm>/);
  assert.equal(qa.status, 2);
  const gpu = gizzyWithoutMotor(['gpu', 'nada']);
  assert.match(gpu.stderr, /uso: gizzy gpu info \| install/);
  assert.equal(gpu.status, 2);
  const usage = gizzyWithoutMotor(['nada']);
  assert.match(usage.stderr, /setup \| models \| gpu \| qa \| sounds/);
});

test('the hook does catch a motor import (the test above would otherwise prove nothing)', () => {
  const run = spawnSync(process.execPath, ['--import', `data:text/javascript,${encodeURIComponent(HOOK)}`, '-e', "await import('../motor/scripts/qwen3-tts.ts')", '--input-type=module'], {
    cwd: NUCLEO, encoding: 'utf8',
  });
  assert.match(run.stderr, /motor carregado/);
});
