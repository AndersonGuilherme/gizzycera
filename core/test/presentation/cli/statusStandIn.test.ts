import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { projectRepository } from '../../../src/presentation/cli/composition.ts';
import { projectStages } from '../../../src/presentation/cli/composition/status.ts';
import { voiceWorkshop } from '../../../src/presentation/cli/composition/voiceWorkshop.ts';
import { FakeVoice } from '../../doubles/FakeVoice.ts';

async function geminiProject(): Promise<string> {
  const folder = join(await mkdtemp(join(tmpdir(), 'gizzy-stand-in-')), 'project');
  await cp('test/fixtures/minimal-project', folder, { recursive: true });
  await rm(join(folder, 'voice'), { recursive: true });
  const projectFile = join(folder, 'project.json');
  const project = JSON.parse(await readFile(projectFile, 'utf8'));
  await writeFile(projectFile, JSON.stringify({ ...project, voice: { provider: 'gemini' } }));
  return folder;
}

const voicesOf = async (folder: string, localStandIn?: () => boolean) => {
  const { stages, pending } = await projectStages({ localStandIn }).run(folder);
  const report = stages.each().find(({ stage }) => stage === 'voices')!;
  return { stale: report.stale, missing: report.missing, pending: pending?.voices.map((cost) => cost.dollars()) };
};

test('lines made by the local stand-in are current while it stands in, free, and out of date for the paid voice', async (context) => {
  context.mock.method(globalThis, 'fetch', async () => assert.fail('no paid call'));
  const folder = await geminiProject();
  const project = await projectRepository().load(folder);
  const workshop = voiceWorkshop({ qwen: () => new FakeVoice(), configured: () => '0.6b', whisperReady: () => false });
  const before = await voicesOf(folder, () => true);
  assert.deepEqual(before.missing, ['1', '2']);
  assert.deepEqual(before.pending, [0, 0], 'the stand-in costs nothing');
  await workshop.lines(folder, project, { whisper: false, localStandIn: true }).run(project);
  assert.deepEqual(await voicesOf(folder, () => true), { stale: [], missing: [], pending: [] });
  const paid = await voicesOf(folder);
  assert.deepEqual(paid.stale, ['1', '2'], 'with the key, the paid voice makes them again');
});
