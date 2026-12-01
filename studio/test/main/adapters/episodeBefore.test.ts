import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { episodeBeforeOf } from '../../../src/main/adapters/episodeBefore.ts';

const EPISODE = { version: 1, parts: [{ id: 'part-1', from: '01', to: '03', status: 'draft' }] };

async function withFolders(use: (project: string, outside: string) => Promise<void>): Promise<void> {
  const parent = await mkdtemp(join(tmpdir(), 'gizzy-episode-before-'));
  try {
    const [project, outside] = [join(parent, 'projeto'), join(parent, 'fora')];
    await Promise.all([mkdir(project), mkdir(outside)]);
    await use(project, outside);
  } finally {
    await rm(parent, { recursive: true, force: true });
  }
}

test('the episode.json before a run, as it is on disk (raw JSON, for undo)', async () => {
  await withFolders(async (project) => {
    await writeFile(join(project, 'episode.json'), JSON.stringify(EPISODE));
    assert.deepEqual(await episodeBeforeOf(project), { episodeBefore: EPISODE });
  });
});

test('an episode.json whose link leads out of the project is not read: a warning says undo will not bring it back', async () => {
  await withFolders(async (project, outside) => {
    await writeFile(join(outside, 'episode.json'), JSON.stringify(EPISODE));
    await symlink(join(outside, 'episode.json'), join(project, 'episode.json'));
    const before = await episodeBeforeOf(project);
    assert.equal('episodeBefore' in before, false);
    assert.match(before.episodeBeforeProblem ?? '', /episode\.json leva para fora da pasta do projeto[\s\S]*desfazer/);
  });
});

test('one that is not JSON, or is missing, is said too (never swallowed)', async () => {
  await withFolders(async (project) => {
    assert.match((await episodeBeforeOf(project)).episodeBeforeProblem ?? '', /desfazer/);
    await writeFile(join(project, 'episode.json'), '{ quebrado');
    assert.match((await episodeBeforeOf(project)).episodeBeforeProblem ?? '', /JSON/);
  });
});
