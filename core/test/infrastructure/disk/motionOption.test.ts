import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DiskProjectRepository } from '../../../src/infrastructure/disk/DiskProjectRepository.ts';
import { FakeRigCatalog } from '../../doubles/FakeRigCatalog.ts';

const FIXTURE = fileURLToPath(new URL('../../fixtures/minimal-project/', import.meta.url));
const folders: string[] = [];
after(() => Promise.all(folders.map((folder) => rm(folder, { recursive: true, force: true }))));

async function merge(folder: string, file: string, partial: Record<string, unknown>): Promise<void> {
  const path = join(folder, file);
  const json = JSON.parse(await readFile(path, 'utf8')) as Record<string, unknown>;
  await writeFile(path, JSON.stringify({ ...json, ...partial }));
}

async function copy(): Promise<string> {
  const folder = await mkdtemp(join(tmpdir(), 'gizzy-motion-'));
  folders.push(folder);
  await cp(FIXTURE, folder, { recursive: true });
  await merge(folder, 'cast/ana.json', { rig: 'test', parameters: { skin: '#f0c8a0' } });
  return folder;
}

const load = (folder: string) => new DiskProjectRepository({ catalog: new FakeRigCatalog() }).load(folder);

async function loadWithProject(partial: Record<string, unknown>) {
  const folder = await copy();
  await merge(folder, 'project.json', partial);
  return load(folder);
}

async function loadWithBeat(beat: Record<string, unknown>) {
  const folder = await copy();
  const path = join(folder, 'script.json');
  const script = JSON.parse(await readFile(path, 'utf8')) as { lines: Record<string, unknown>[] };
  script.lines[1] = { ...script.lines[1], text: 'Hoje [vamos] aprender.', beats: [beat] };
  await writeFile(path, JSON.stringify(script));
  return load(folder);
}

test('motion is standard by default, accepts gentle and refuses anything else', async () => {
  assert.equal((await loadWithProject({})).motion(), 'standard');
  assert.equal((await loadWithProject({ motion: 'gentle' })).motion(), 'gentle');
  await assert.rejects(loadWithProject({ motion: 'wild' }), /project\.json › motion/);
});

test('a camera set by a beat is validated like a scene camera', async () => {
  const project = await loadWithBeat({ camera: { type: 'shake', intensity: 0.5 } });
  assert.deepEqual(project.script().lines().each()[1]!.beats(), [{ camera: { type: 'shake', intensity: 0.5 } }]);
  await assert.rejects(loadWithBeat({ camera: { type: 'spin' } }), /lines\[1\]\.beats\[0\]\.camera\.type: "spin" inválido/);
  await assert.rejects(loadWithBeat({ camera: { type: 'shake', intensity: -1 } }), /lines\[1\]\.beats\[0\]\.camera\.intensity/);
});
