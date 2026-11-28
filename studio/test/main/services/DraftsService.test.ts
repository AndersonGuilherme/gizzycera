import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DraftsService } from '../../../src/main/services/DraftsService.ts';
import type { DesktopShell } from '../../../src/main/ports/DesktopShell.ts';
import { MemoryDisk, MemoryTrash } from '../../doubles/scriptFakes.ts';

class LoggedShell implements DesktopShell {
  readonly opened: string[] = [];

  async openFolder(path: string): Promise<void> {
    this.opened.push(path);
  }

  async copyText(): Promise<void> {}

  async saveCopy(): Promise<string | null> {
    return null;
  }
}

function setup(root: string | null = '/projetos') {
  const disk = new MemoryDisk();
  disk.files.set('/projetos/gatos.draft/answer.json', '{}');
  disk.files.set('/projetos/gatos.draft/problems.txt', 'fala 02: pose\nfala 03: fala\n');
  disk.times.set('/projetos/gatos.draft', 20);
  disk.files.set('/projetos/velho.draft/answer.txt', 'texto');
  disk.files.set('/projetos/velho.draft/problems.txt', 'a resposta não é um JSON válido\n');
  disk.times.set('/projetos/velho.draft', 10);
  disk.put('/projetos/um-projeto', 'project.json', { title: 'Um' });
  disk.files.set('/projetos/sem-problemas.draft/answer.json', '{}');
  const shell = new LoggedShell();
  const trash = new MemoryTrash(disk);
  return { disk, shell, trash, drafts: new DraftsService({ disk, shell, trash, projectsFolder: async () => root }) };
}

test('the drafts of the projects folder are listed by name, with their problem count, newest first', async () => {
  const { drafts } = setup();
  assert.deepEqual(await drafts.list(), [
    { folder: '/projetos/gatos.draft', name: 'gatos', modified: 20, problems: 2 },
    { folder: '/projetos/velho.draft', name: 'velho', modified: 10, problems: 1 },
  ]);
  assert.deepEqual(await setup(null).drafts.list(), []);
});

test('a draft opens in the file manager and goes to the trash; nothing else does', async () => {
  const { drafts, shell, trash } = setup();
  assert.equal(await drafts.open('/projetos/gatos.draft'), true);
  assert.deepEqual(shell.opened, ['/projetos/gatos.draft']);
  assert.equal(await drafts.trash('/projetos/velho.draft/'), true);
  assert.deepEqual(trash.trashed, ['/projetos/velho.draft']);
  for (const folder of ['/projetos/um-projeto', '/projetos', '/projetos/sem-problemas.draft', '/etc/x.draft', '/projetos/gatos.draft/../um-projeto', '/projetos/a/b.draft']) {
    await assert.rejects(drafts.open(folder), { code: 'invalid-request' }, folder);
    await assert.rejects(drafts.trash(folder), { code: 'invalid-request' }, folder);
  }
  assert.deepEqual(shell.opened, ['/projetos/gatos.draft']);
});

test('a draft a failed run kept outside the projects folder opens too, by its exact path only', async () => {
  const { drafts, disk, shell } = setup();
  disk.files.set('/longe/projeto.draft/problems.txt', 'p\n');
  await assert.rejects(drafts.open('/longe/projeto.draft'), { code: 'invalid-request' });
  drafts.remember('/longe/projeto.draft');
  assert.equal(await drafts.open('/longe/projeto.draft'), true);
  assert.deepEqual(shell.opened, ['/longe/projeto.draft']);
  await assert.rejects(drafts.open('/longe/outro.draft'), { code: 'invalid-request' });
});
