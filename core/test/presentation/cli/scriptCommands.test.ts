import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { newCommand, scriptCommand } from '../../../src/presentation/cli/commands/scriptCommands.ts';

const CORE = fileURLToPath(new URL('../../../', import.meta.url));
const IDEA_FILE = join(CORE, 'test/fixtures/ai/story-idea.json');
const ANSWER = readFileSync(join(CORE, 'test/fixtures/ai/story-answer.json'), 'utf8');
const KEY_VARIABLES = /^(ANTHROPIC|OPENAI|GEMINI|ELEVENLABS|FISH)_API_KEY$/;

// Every temporary folder of these tests, removed at the end.
const TEMPORARY: string[] = [];
function temporary(prefix: string): string {
  const folder = mkdtempSync(join(tmpdir(), prefix));
  TEMPORARY.push(folder);
  return folder;
}
after(() => TEMPORARY.forEach((folder) => rmSync(folder, { recursive: true, force: true })));

// A clean environment: a temporary HOME and none of the real key variables, so nothing reaches a real service.
function gizzy(args: string[]) {
  const home = temporary('gizzy-script-home-');
  const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !KEY_VARIABLES.test(name)));
  return spawnSync(process.execPath, ['src/presentation/cli/gizzy.ts', ...args], { cwd: CORE, encoding: 'utf8', env: { ...env, HOME: home } });
}

// The Anthropic API answering every call with the fixed answer (no network).
function fakeAnthropic() {
  const calls: string[] = [];
  const fetch = (async (url: string | URL | Request) => {
    calls.push(String(url));
    return new Response(JSON.stringify({ content: [{ type: 'text', text: ANSWER }], usage: { input_tokens: 9000, output_tokens: 1500 } }));
  }) as typeof globalThis.fetch;
  return { calls, overrides: { fetch, keys: { get: () => 'sk-teste', hint: () => 'defina' } } };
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

test('gizzy new: the estimate first, then the project written from the idea and self-reviewed; gizzy script writes it again keeping the voice', async () => {
  const folder = join(temporary('gizzy-new-'), 'gatos');
  const { calls, overrides } = fakeAnthropic();
  const output = await printed(() => newCommand(['--idea', IDEA_FILE, folder, '--provider', 'anthropic'], overrides));
  assert.match(output, /^custo estimado \(anthropic, modelo claude-sonnet-5-5\): até US\$ 0,\d+ na primeira chamada, até US\$ \d+,\d+ com 3 correções e a autorrevisão/);
  assert.match(output, /roteiro: 3 fala\(s\), 3 personagem\(ns\), 0 rodada\(s\) de correção → .*gatos/);
  assert.match(output, /uso: 2 chamada\(s\), 18000 tokens de entrada, 3000 de saída/);
  assert.match(output, /autorrevisão: aplicada; 0 item\(ns\) em aberto, \d+ medição\(ões\) reprovada\(s\) → .*revisao-do-roteiro\.md/);
  assert.match(readFileSync(join(folder, 'output/revisao-do-roteiro.md'), 'utf8'), /^# Revisão do roteiro/);
  assert.match(output, /próximo passo: gizzy check .*gatos/);
  assert.deepEqual(calls, ['https://api.anthropic.com/v1/messages', 'https://api.anthropic.com/v1/messages'], 'the script, then its self-review');
  assert.deepEqual(JSON.parse(readFileSync(join(folder, 'idea.json'), 'utf8')), JSON.parse(readFileSync(IDEA_FILE, 'utf8')));

  const project = JSON.parse(readFileSync(join(folder, 'project.json'), 'utf8'));
  writeFileSync(join(folder, 'project.json'), JSON.stringify({ ...project, voice: { provider: 'qwen', model: '0.6b' } }));
  await printed(() => scriptCommand([folder, '--provider', 'anthropic', '--sem-revisao'], overrides));
  assert.equal(calls.length, 3, '--sem-revisao: the script only');
  assert.deepEqual(JSON.parse(readFileSync(join(folder, 'project.json'), 'utf8')).voice, { provider: 'qwen', model: '0.6b' });
  assert.deepEqual(['audience', 'motion'].filter((field) => field in JSON.parse(readFileSync(join(folder, 'project.json'), 'utf8'))), [], 'nothing invented');

  const check = gizzy(['check', folder]);
  assert.match(check.stdout, /0 erro\(s\)/);
});

test('gizzy new --audience: the audience goes to project.json (kids also moves the camera gently); an unknown one is a usage error', async () => {
  const folder = join(temporary('gizzy-new-'), 'gatos');
  const { overrides } = fakeAnthropic();
  await printed(() => newCommand(['--idea', IDEA_FILE, folder, '--provider', 'anthropic', '--audience', 'kids'], overrides));
  const project = JSON.parse(readFileSync(join(folder, 'project.json'), 'utf8'));
  assert.deepEqual([project.audience, project.motion], ['kids', 'gentle']);
  writeFileSync(join(folder, 'project.json'), JSON.stringify({ ...project, motion: 'standard' }));
  await printed(() => scriptCommand([folder, '--provider', 'anthropic'], overrides));
  const again = JSON.parse(readFileSync(join(folder, 'project.json'), 'utf8'));
  assert.deepEqual([again.audience, again.motion], ['kids', 'standard'], 'gizzy script keeps the stored audience and motion');
  writeFileSync(join(folder, 'project.json'), JSON.stringify({ ...project, audience: 'general', motion: undefined }));
  await printed(() => scriptCommand([folder, '--provider', 'anthropic'], overrides));
  const general = JSON.parse(readFileSync(join(folder, 'project.json'), 'utf8'));
  assert.deepEqual([general.audience, 'motion' in general], ['general', false], 'a kept audience never invents a motion');
  writeFileSync(join(folder, 'project.json'), JSON.stringify({ ...project, music: { track: 'lively-farmyard', volume: 0.5 } }));
  await printed(() => scriptCommand([folder, '--provider', 'anthropic'], overrides));
  const music = JSON.parse(readFileSync(join(folder, 'project.json'), 'utf8')).music;
  assert.deepEqual(music, { track: 'lively-farmyard', volume: 0.5 }, 'gizzy script keeps the music the person set');
  const wrong = gizzy(['new', '--idea', IDEA_FILE, join(temporary('gizzy-new-'), 'p'), '--audience', 'teens']);
  assert.equal(wrong.status, 2);
  assert.match(wrong.stderr, /público "teens" inválido \(use general, kids\)/);
  assert.equal(gizzy(['script', folder, '--audience', 'kids']).status, 2);
});

test('--estimate prints the cost and calls nothing', async () => {
  const folder = join(temporary('gizzy-new-'), 'gatos');
  const { calls, overrides } = fakeAnthropic();
  const output = await printed(() => newCommand(['--idea', IDEA_FILE, folder, '--estimate'], overrides));
  assert.match(output, /custo estimado \(anthropic/);
  assert.deepEqual(calls, []);
});

test('wrong usage exits with 2; a missing or invalid idea, or an existing project, exits with 1 and a readable message', () => {
  for (const args of [['new', 'pasta'], ['new', '--idea', IDEA_FILE], ['new', '--idea', IDEA_FILE, 'a', 'b'], ['script'], ['new', '--idea', IDEA_FILE, 'x', '--oops']]) {
    const run = gizzy(args);
    assert.equal(run.status, 2, args.join(' '));
    assert.match(run.stderr, /^uso: gizzy (new --idea <ideia\.json> <pasta>|script <pasta>) \[--provider anthropic\|openai\|gemini\] \[--estimate\]/);
  }
  const parent = temporary('gizzy-new-cli-');
  const missing = gizzy(['new', '--idea', join(parent, 'nada.json'), join(parent, 'p')]);
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /nada\.json: arquivo não encontrado/);

  const folderAsIdea = gizzy(['new', '--idea', parent, join(parent, 'p')]);
  assert.equal(folderAsIdea.status, 1);
  assert.match(folderAsIdea.stderr, /: é uma pasta, não um arquivo/);
  // POSIX modes only (chmod 000 does not lock a file on Windows).
  if (process.platform !== 'win32') {
    const locked = join(parent, 'trancada.json');
    writeFileSync(locked, '{}');
    chmodSync(locked, 0o000);
    const denied = gizzy(['new', '--idea', locked, join(parent, 'p')]);
    // As root the file is readable anyway: then it is an invalid idea, never "not found".
    assert.match(denied.stderr, process.getuid?.() === 0 ? /trancada\.json: ideia inválida/ : /trancada\.json: sem permissão para ler o arquivo/);
  }

  const wrong = join(parent, 'errada.json');
  writeFileSync(wrong, JSON.stringify({ format: 'podcast', aspect: '9:16', targetSeconds: 5 }));
  const invalid = gizzy(['new', '--idea', wrong, join(parent, 'p')]);
  assert.equal(invalid.status, 1);
  assert.match(invalid.stderr, /errada\.json: ideia inválida:\n- format: "podcast" inválido \(use story, lesson\)\n- targetSeconds: use um número inteiro/);
  assert.doesNotMatch(invalid.stderr, /at .*\.ts:\d+/);

  const existing = join(parent, 'existente');
  mkdirSync(existing);
  writeFileSync(join(existing, 'project.json'), '{}');
  const taken = gizzy(['new', '--idea', IDEA_FILE, existing]);
  assert.equal(taken.status, 1);
  assert.match(taken.stderr, /já existe um projeto em .*existente \(para refazer o roteiro: gizzy script/);

  const noIdea = gizzy(['script', existing]);
  assert.equal(noIdea.status, 1);
  assert.match(noIdea.stderr, /existente\/idea\.json: arquivo não encontrado/);
});

test('without any text key: the estimate, then the key error with where to put it (no call is made)', () => {
  const parent = temporary('gizzy-new-cli-');
  const run = gizzy(['new', '--idea', IDEA_FILE, join(parent, 'p')]);
  assert.equal(run.status, 1);
  assert.match(run.stdout, /custo estimado \(anthropic/);
  assert.match(run.stderr, /chave da anthropic não encontrada: defina ANTHROPIC_API_KEY/);
  const unknown = gizzy(['new', '--idea', IDEA_FILE, join(parent, 'p'), '--provider', 'mistral']);
  assert.equal(unknown.status, 2);
  assert.match(unknown.stderr, /provedor "mistral" inválido \(use anthropic, openai, gemini\)/);
});
