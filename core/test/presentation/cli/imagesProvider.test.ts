import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { KeyStore } from '../../../src/application/ports/KeyStore.ts';
import { imagesCommand } from '../../../src/presentation/cli/commands/imagesCommand.ts';
import { projectStages } from '../../../src/presentation/cli/composition/status.ts';
import { pngOfSize } from '../../doubles/FakeImageProvider.ts';

type Json = Record<string, unknown>;
const FIXTURE = fileURLToPath(new URL('../../fixtures/minimal-project', import.meta.url));
const tempFolders: string[] = [];
after(() => Promise.all(tempFolders.map((folder) => rm(folder, { recursive: true, force: true }))));

const readJson = async (path: string) => JSON.parse(await readFile(path, 'utf8')) as Json;
// A Gemini key and a fal key: without its own imageProvider, the project would default to Gemini (the first with a key).
const keys: KeyStore = { get: (name) => (name === 'gemini' || name === 'fal' ? 'secreta' : undefined), hint: () => 'defina a chave' };
const body = { images: [{ url: `data:image/png;base64,${Buffer.from(pngOfSize(1216, 2160)).toString('base64')}` }] };
const fetch = (async () => new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } })) as typeof globalThis.fetch;

// The minimal project, without imageProvider, with line 1 on a generated scenario.
async function projectFolder(): Promise<string> {
  const folder = await mkdtemp(join(tmpdir(), 'gizzy-images-provider-'));
  tempFolders.push(folder);
  await cp(FIXTURE, folder, { recursive: true, filter: (path) => !path.includes('/voice') && !path.includes('/output') });
  const script = await readJson(join(folder, 'script.json'));
  const [first, ...rest] = script.lines as Json[];
  const scene = { type: 'scenario', background: { generate: { prompt: 'uma praça' } }, characters: [{ character: 'ana', position: 'center' }] };
  await writeFile(join(folder, 'script.json'), JSON.stringify({ ...script, lines: [{ ...first, scene }, ...rest] }));
  return folder;
}

const quietly = async (run: () => Promise<void>) => {
  const log = console.log;
  console.log = () => undefined;
  await run().finally(() => (console.log = log));
};

async function scenes(folder: string) {
  const { stages } = await projectStages({ keys }).run(folder);
  const { stale, missing } = stages.each().find(({ stage }) => stage === 'scenarios')!;
  return { stale, missing };
}

test('an image made with a provider other than the default one: the project keeps that provider, so the stage counts it done', async () => {
  const folder = await projectFolder();
  const before = await readJson(join(folder, 'project.json'));
  await quietly(() => imagesCommand([folder, '--provider', 'fal', '--only', '1'], { fetch, keys }));
  assert.deepEqual(await readJson(join(folder, 'project.json')), { ...before, imageProvider: 'fal' });
  assert.deepEqual(await scenes(folder), { stale: [], missing: [] });
});

test('a later change of the project provider marks the image stale (it would be made again, and paid again)', async () => {
  const folder = await projectFolder();
  await quietly(() => imagesCommand([folder, '--provider', 'fal', '--only', '1'], { fetch, keys }));
  await writeFile(join(folder, 'project.json'), JSON.stringify({ ...(await readJson(join(folder, 'project.json'))), imageProvider: 'gemini' }));
  assert.deepEqual(await scenes(folder), { stale: ['1'], missing: [] });
});

test('--estimate leaves project.json alone: only making the images is a choice of provider', async () => {
  const folder = await projectFolder();
  const before = await readFile(join(folder, 'project.json'), 'utf8');
  await quietly(() => imagesCommand([folder, '--provider', 'fal', '--estimate'], { fetch, keys }));
  assert.equal(await readFile(join(folder, 'project.json'), 'utf8'), before);
});
