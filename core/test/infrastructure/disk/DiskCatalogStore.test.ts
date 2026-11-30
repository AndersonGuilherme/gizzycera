import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { CatalogIndexEntry } from '../../../src/application/ports/Catalog.ts';
import { DiskCatalogStore } from '../../../src/infrastructure/disk/DiskCatalogStore.ts';

const entry = (id: string): CatalogIndexEntry => ({
  kind: 'prop', id, names: { 'pt-BR': id, en: id }, group: 'toys', groupNames: { 'pt-BR': 'b', en: 't' }, tags: { 'pt-BR': [], en: [] }, colors: [], thumb: `thumbs/prop/${id}.webp`,
});

test('writes catalog.json with each thumbnail versioned by its content, and removes the thumbnails no entry lists', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'catalog-'));
  try {
    await mkdir(join(folder, 'thumbs', 'prop'), { recursive: true });
    await writeFile(join(folder, 'thumbs', 'prop', 'ball.webp'), 'x');
    await writeFile(join(folder, 'thumbs', 'prop', 'gone.webp'), 'x');
    await new DiskCatalogStore().save(folder, [entry('ball')]);
    assert.deepEqual(await readdir(join(folder, 'thumbs', 'prop')), ['ball.webp']);
    const text = await readFile(join(folder, 'catalog.json'), 'utf8');
    assert.ok(text.endsWith('}\n]\n'));
    assert.equal(JSON.parse(text)[0].id, 'ball');
    // sha256("x"), first 10 hex digits: a changed drawing gets a new URL, an unchanged one keeps it.
    assert.equal(JSON.parse(text)[0].thumb, 'thumbs/prop/ball.webp?v=2d711642b7');
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});

test('versions the audio previews too, and removes the previews no entry lists', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'catalog-'));
  try {
    await mkdir(join(folder, 'audio'), { recursive: true });
    await writeFile(join(folder, 'audio', 'hop.mp3'), 'x');
    await writeFile(join(folder, 'audio', 'gone.mp3'), 'x');
    const track: CatalogIndexEntry = { kind: 'music', id: 'hop', names: { 'pt-BR': 'h', en: 'h' }, group: 'happy', groupNames: { 'pt-BR': 'a', en: 'h' }, tags: { 'pt-BR': [], en: [] }, colors: [], audio: 'audio/hop.mp3' };
    await new DiskCatalogStore().save(folder, [track]);
    assert.deepEqual(await readdir(join(folder, 'audio')), ['hop.mp3']);
    assert.equal(JSON.parse(await readFile(join(folder, 'catalog.json'), 'utf8'))[0].audio, 'audio/hop.mp3?v=2d711642b7');
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});
